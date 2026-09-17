import jwt from 'jsonwebtoken';
import { ApiError } from '../utils/apiError.js';
import User from '../models/User.js';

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

    const decodedToken = jwt.verify(token, process.env.JWT_SECRET || 'secret-key');
    const user = await User.findById(decodedToken.id).select('-password');

    if (!user) {
      throw new ApiError(401, 'User associated with token no longer exists');
    }

    if (user.status !== 'active') {
      throw new ApiError(403, 'User account is disabled');
    }

    req.user = user;
    next();
  } catch (error) {
    next(new ApiError(401, error?.message || 'Invalid access token'));
  }
};
