import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { logAudit } from '../utils/auditLogger.js';

const ALLOWED_STAFF_ROLES = ['admin', 'manager', 'accountant', 'cashier', 'staff'];
const ALLOWED_STATUSES = ['active', 'inactive', 'suspended'];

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
      role: ALLOWED_STAFF_ROLES.includes(role) ? role : 'staff',
      businessId,
      status: 'active'
    });

    await logAudit({
      businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'CREATE_STAFF',
      module: 'Staff',
      details: `Added ${user.name} (${user.role})`,
      ipAddress: req.ip
    });

    user.password = undefined;
    res.status(201).json(new ApiResponse(201, { user }, 'Staff member added'));
  } catch (error) { next(error); }
};

export const updateStaffStatus = async (req, res, next) => {
  try {
    if (!['admin', 'superAdmin'].includes(req.user.role)) {
      throw new ApiError(403, 'Only admin users can update staff accounts');
    }

    const { id } = req.params;
    const { status, role, name, mobile } = req.body;

    const targetUser = await User.findOne({ _id: id, businessId: req.user.businessId }).select('-password');
    if (!targetUser) throw new ApiError(404, 'Staff member not found');

    if (String(targetUser._id) === String(req.user._id) && status && status !== 'active') {
      throw new ApiError(400, 'You cannot deactivate your own active account');
    }

    if (name !== undefined && String(name).trim()) targetUser.name = String(name).trim();
    if (mobile !== undefined && String(mobile).trim()) targetUser.mobile = String(mobile).trim();
    if (status !== undefined) {
      if (!ALLOWED_STATUSES.includes(status)) throw new ApiError(400, 'Invalid staff status');
      targetUser.status = status;
    }
    if (role !== undefined && targetUser.role !== 'superAdmin') {
      if (!ALLOWED_STAFF_ROLES.includes(role)) throw new ApiError(400, 'Invalid staff role');
      targetUser.role = role;
    }

    await targetUser.save();

    await logAudit({
      businessId: req.user.businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'UPDATE_STAFF',
      module: 'Staff',
      details: `Updated ${targetUser.name}: role=${targetUser.role}, status=${targetUser.status}`,
      ipAddress: req.ip
    });

    res.status(200).json(new ApiResponse(200, { user: targetUser }, 'Staff account updated'));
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
