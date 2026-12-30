import { processPayment, updatePaymentRecord, deletePaymentRecord } from '../services/paymentService.js';
import Payment from '../models/Payment.js';
import User from '../models/User.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { logAudit } from '../utils/auditLogger.js';

export const createPayment = async (req, res, next) => {
  try {
    if (!['admin', 'superAdmin', 'accountant'].includes(req.user.role)) {
      throw new ApiError(403, 'Only admin or accountant users can record payments and receipts');
    }

    const businessId = req.user.businessId;
    const payment = await processPayment({
      businessId,
      userId: req.user._id,
      paymentData: req.body
    });

    await logAudit({
      businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'CREATE_PAYMENT',
      module: 'Payments',
      details: `${payment.type} ${payment.paymentNumber} (${payment.partyName}) ₹${payment.amount}`,
      ipAddress: req.ip
    });

    res.status(201).json(new ApiResponse(201, { payment }, `Payment ${payment.paymentNumber} recorded successfully`));
  } catch (error) { next(error); }
};

export const getPayments = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { type, partyId, mode, page = 1, limit = 20 } = req.query;

    const query = { businessId };
    if (type) query.type = type;
    if (partyId) query.partyId = partyId;
    if (mode) query.paymentMode = mode;

    const payments = await Payment.find(query)
      .populate({ path: 'createdBy', select: 'name', model: User })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const count = await Payment.countDocuments(query);

    res.status(200).json(new ApiResponse(200, {
      payments,
      totalPages: Math.ceil(count / limit),
      totalPayments: count
    }, 'Payments retrieved'));
  } catch (error) { next(error); }
};

export const updatePayment = async (req, res, next) => {
  try {
    if (!['admin', 'superAdmin', 'accountant'].includes(req.user.role)) {
      throw new ApiError(403, 'Only admin or accountant users can update payments and receipts');
    }

    const payment = await updatePaymentRecord({
      paymentId: req.params.id,
      businessId: req.user.businessId,
      userId: req.user._id,
      updatePayload: req.body
    });

    await logAudit({
      businessId: req.user.businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'UPDATE_PAYMENT',
      module: 'Payments',
      details: `Updated ${payment.paymentNumber} amount ₹${payment.amount}`,
      ipAddress: req.ip
    });

    res.status(200).json(new ApiResponse(200, { payment }, 'Payment updated successfully'));
  } catch (error) { next(error); }
};

export const deletePayment = async (req, res, next) => {
  try {
    if (!['admin', 'superAdmin', 'accountant'].includes(req.user.role)) {
      throw new ApiError(403, 'Only admin or accountant users can delete payments and receipts');
    }

    const deleted = await deletePaymentRecord({
      paymentId: req.params.id,
      businessId: req.user.businessId,
      userId: req.user._id
    });

    await logAudit({
      businessId: req.user.businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'DELETE_PAYMENT',
      module: 'Payments',
      details: `Deleted ${deleted.paymentNumber} (${deleted.partyName}) ₹${deleted.amount}`,
      ipAddress: req.ip
    });

    res.status(200).json(new ApiResponse(200, {}, 'Payment deleted successfully'));
  } catch (error) { next(error); }
};