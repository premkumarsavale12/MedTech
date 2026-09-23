import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../models/User.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

const generateToken = (user) => {
  return jwt.sign({
    id: user._id,
    sessionVersion: user.sessionVersion,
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
    const { email, password } = req.body;

    if (!email || !password) {
      throw new ApiError(400, 'Please provide email and password');
    }

    // Check for user
    const user = await User.findOne({ email }).select('+password +sessionVersion');
    if (!user) {
      throw new ApiError(401, 'Invalid credentials');
    }

    // Check if user is active
    if (user.status !== 'active') {
      throw new ApiError(403, 'Your account is disabled. Please contact support.');
    }

    // Check if password matches
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      throw new ApiError(401, 'Invalid credentials');
    }

    // A successful login starts a new session and invalidates all older tokens.
    user.sessionVersion += 1;
    await user.save({ validateBeforeSave: false });

    const token = generateToken(user);
    user.password = undefined;

    res.status(200).json(
      new ApiResponse(200, { user, token }, 'Login successful')
    );
  } catch (error) {
    next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { $inc: { sessionVersion: 1 } });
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
    res.status(200).json(new ApiResponse(200, { user }, 'Profile retrieved successfully'));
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
    const { email } = req.body;
    const user = await User.findOne({ email });

    if (!user) {
      throw new ApiError(404, 'There is no user with that email');
    }

    // Generate token
    const resetToken = crypto.randomBytes(20).toString('hex');

    // Hash token and set to resetPasswordToken field
    user.resetPasswordToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    // Set expire (10 minutes)
    user.resetPasswordExpire = Date.now() + 10 * 60 * 1000;
    await user.save({ validateBeforeSave: false });

    // In a real app, send email here. For now, we return it for testing.
    res.status(200).json(
      new ApiResponse(200, { resetToken }, 'Password reset token generated. Check your email (or use this token).')
    );
  } 
  catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    // Get hashed token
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

    // Set new password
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