import jwt from 'jsonwebtoken';
import { ApiError } from '../utils/apiError.js';
import User from '../models/User.js';
import Business from '../models/Business.js';
import { ensureBusinessTenantDatabase } from '../config/db.js';
import { isCurrentSessionVersion } from '../utils/sessionVersion.js';

export const verifyJWT = async (req, res, next) => {
  try {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.accessToken) {
      token = req.cookies.accessToken;
    }

    if (!token) {
      throw new ApiError(401, 'Not authorized to access this route');
    }

    const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decodedToken.id).select('+sessionVersion -password');

    if (!user) {
      throw new ApiError(401, 'User associated with token no longer exists');
    }

    if (user.status !== 'active') {
      throw new ApiError(403, 'User account is disabled');
    }

    if (!isCurrentSessionVersion(decodedToken.sessionVersion, user.sessionVersion)) {
      throw new ApiError(401, 'Session expired. Please log in again.');
    }

    const activeBusinessId = user.role === 'superAdmin'
      ? (decodedToken.businessId || null)
      : user.businessId;

    if (activeBusinessId) {
      const business = await Business.findById(activeBusinessId)
        .select('databaseName medicalName businessName');
      if (!business) {
        throw new ApiError(403, 'Business linked to this user no longer exists');
      }
      req.tenantDatabaseName = await ensureBusinessTenantDatabase(business);
      req.activeBusinessId = activeBusinessId;
      user.businessId = activeBusinessId;
    }

    req.user = user;
    next();
  } catch (error) {
    if (error instanceof ApiError) {
      next(error);
      return;
    }
    next(new ApiError(401, error?.message || 'Invalid access token'));
  }
};