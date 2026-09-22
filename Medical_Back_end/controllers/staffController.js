import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

export const getStaffMembers = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const staff = await User.find({ businessId }).select('-password').sort({ createdAt: -1 });
    res.status(200).json(new ApiResponse(200, { staff }, 'Staff members retrieved'));
  } catch (error) { next(error); }
};

export const createStaffMember = async (req, res, next) => {
  try {
    if (!['admin', 'superAdmin'].includes(req.user.role)) {
      throw new ApiError(403, 'Only admin users can create new staff accounts');
    }

    const businessId = req.user.businessId;
    const { name, email, mobile, password, role } = req.body;

    const existing = await User.findOne({ $or: [{ email }, { mobile }] });
    if (existing) throw new ApiError(400, 'User with this email or mobile already exists');

    const user = await User.create({
      name,
      email,
      mobile,
      password,
      role: role || 'staff',
      businessId,
      status: 'active'
    });

    user.password = undefined;
    res.status(201).json(new ApiResponse(201, { user }, 'Staff member added'));
  } catch (error) { next(error); }
};

export const updateStaffStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, role } = req.body;
    const user = await User.findOneAndUpdate(
      { _id: id, businessId: req.user.businessId },
      { status, role },
      { new: true }
    ).select('-password');
    if (!user) throw new ApiError(404, 'Staff member not found');
    res.status(200).json(new ApiResponse(200, { user }, 'Staff status updated'));
  } catch (error) { next(error); }
};

export const getAuditLogs = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { page = 1, limit = 25 } = req.query;

    const logs = await AuditLog.find({ businessId })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const count = await AuditLog.countDocuments({ businessId });

    res.status(200).json(new ApiResponse(200, {
      logs,
      totalPages: Math.ceil(count / limit),
      totalLogs: count
    }, 'Audit logs retrieved'));
  } catch (error) { next(error); }
};
