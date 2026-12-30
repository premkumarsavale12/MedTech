import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../models/User.js';
import Business from '../models/Business.js';
import { ensureBusinessTenantDatabase } from '../config/db.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

export const generateToken = (user, businessId = user.businessId) => {
  return jwt.sign({
    id: user._id,
    sessionVersion: user.sessionVersion,
    businessId: businessId || null,
  }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '2d',
  });
};

export const register = async (req, res, next) => {
  try {
    const { name, email, mobile, password } = req.body;

    // Check for existing user
    const userExists = await User.findOne({ $or: [{ email }, { mobile }] });
    if (userExists) {
      if (userExists.email === email) {
        throw new ApiError(400, 'User with this email already exists');
      }
      if (userExists.mobile === mobile) {
        throw new ApiError(400, 'User with this mobile already exists');
      }
    }

    const user = await User.create({
      name,
      email,
      mobile,
      password,
      role: 'staff'
    });

    const token = generateToken(user);

    // Remove password from response
    user.password = undefined;

    res.status(201).json(
      new ApiResponse(201, { user, token }, 'User registered successfully')
    );
  } catch (error) {
    next(error);
  }
};


export const login = async (req, res, next) => {
  try {
    const { identifier, email, medicalName, loginType, password } = req.body;
    const loginIdentifier = (identifier || email || '').trim();
    const isSuperAdminLogin = loginType === 'superAdmin';
    const isBusinessOwnerLogin = loginType === 'businessOwner';

    if (!loginIdentifier || !password) {
      throw new ApiError(400, 'Please provide medical name or Gmail and password');
    }

    let user;
    if (!isSuperAdminLogin && (medicalName || !loginIdentifier.includes('@'))) {
      const businessName = (medicalName || loginIdentifier).trim();
      const business = await Business.findOne({
        medicalName: { $regex: `^${businessName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
      }).select('_id ownerId');

      if (!business) {
        throw new ApiError(401, 'Invalid credentials');
      }

      user = await User.findById(business.ownerId).select('+password +sessionVersion');
    } else {
      user = await User.findOne({ email: loginIdentifier.toLowerCase() })
        .select('+password +sessionVersion');
    }

    if (!user) {
      throw new ApiError(401, 'Invalid credentials');
    }

    if (isSuperAdminLogin && user.role !== 'superAdmin') {
      throw new ApiError(403, 'This login is only for super administrators');
    }

    if (isBusinessOwnerLogin && user.role === 'superAdmin') {
      throw new ApiError(403, 'Use the Super Admin Login page');
    }

    if (user.status !== 'active') {
      throw new ApiError(403, 'Your account is disabled. Please contact support.');
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      throw new ApiError(401, 'Invalid credentials');

    }

    user = await User.findByIdAndUpdate(
      user._id,
      { $inc: { sessionVersion: 1 } },
      { new: true, runValidators: false }
    ).select('+password +sessionVersion');
    if (!user) {
      throw new ApiError(401, 'User account is no longer available');
    }

    const activeBusinessId = user.businessId || null;
    const token = generateToken(user, activeBusinessId);
    const business = user.businessId
      ? await Business.findById(user.businessId)
        .select('databaseName medicalName businessName')
      : null;
    const tenantDatabaseName = business
      ? await ensureBusinessTenantDatabase(business)

      : '';
    user.password = undefined;

    res.status(200).json(
      new ApiResponse(200, {
        user,
        token,
        tenantDatabaseName,
        activeBusinessId,
      }, 'Login successful')
    );
  } catch (error) {
    next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $inc: { sessionVersion: 1 } },
      { new: true, runValidators: false }
    ).select('+sessionVersion');
    if (!user) {
      throw new ApiError(401, 'User account is no longer available');
    }
    res.status(200).json(new ApiResponse(200, {}, 'Logged out successfully'));
  } catch (error) {
    next(error);
  }
};

export const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      throw new ApiError(404, 'User not found');
    }
    res.status(200).json(new ApiResponse(200, {
      user,
      tenantDatabaseName: req.tenantDatabaseName || '',
      activeBusinessId: req.activeBusinessId || null,
    }, 'Profile retrieved successfully'));
  } catch (error) {
    next(error);
  }
};
0
export const updateProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      throw new ApiError(404, 'User not found');
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const mobile = typeof req.body?.mobile === 'string' ? req.body.mobile.trim() : '';

    if (!name) throw new ApiError(400, 'Name is required');
    if (!mobile) throw new ApiError(400, 'Mobile number is required');

    if (mobile !== user.mobile) {
      const existingMobile = await User.findOne({ _id: { $ne: user._id }, mobile });
      if (existingMobile) {
        throw new ApiError(400, 'Another account already uses this mobile number');
      }
    }

    user.name = name;
    user.mobile = mobile;
    await user.save();

    res.status(200).json(new ApiResponse(200, { user }, 'Profile updated successfully'));
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      throw new ApiError(404, 'User not found');
    }

    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      throw new ApiError(400, 'Incorrect current password');
    }

    user.password = newPassword;
    await user.save();

    res.status(200).json(new ApiResponse(200, {}, 'Password changed successfully'));
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const user = await User.findOne({ email });

    if (!user) {
      throw new ApiError(404, 'There is no user with that email');
    }

    const resetToken = crypto.randomBytes(20).toString('hex');

    user.resetPasswordToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    user.resetPasswordExpire = Date.now() + 10 * 60 * 1000;
    await user.save({ validateBeforeSave: false });

    res.status(200).json(
      new ApiResponse(200, { resetToken }, 'Password reset link generated. It expires in 10 minutes.')
    );
  }
  catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {

    const resetPasswordToken = crypto
      .createHash('sha256')
      .update(req.params.resettoken)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpire: { $gt: Date.now() },
    });

    if (!user) {
      throw new ApiError(400, 'Invalid or expired token');
    }

    user.password = req.body.password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    res.status(200).json(
      new ApiResponse(200, {}, 'Password reset successfully. You can now login.')
    );
  } catch (error) {
    next(error);
  }
};