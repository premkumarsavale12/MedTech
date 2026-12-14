import { processPayment } from '../services/paymentService.js';
import Payment from '../models/Payment.js';
import User from '../models/User.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

export const createPayment = async (req, res, next) => {
  try {
    if (!['admin', 'superAdmin'].includes(req.user.role)) {
      throw new ApiError(403, 'Only admin users can record payments and receipts');
    }

    const businessId = req.user.businessId;
    const payment = await processPayment({
      businessId,
      userId: req.user._id,
      paymentData: req.body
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
    if (!['admin', 'superAdmin'].includes(req.user.role)) {
      throw new ApiError(403, 'Only admin users can update payments and receipts');
    }

    const { id } = req.params;
    const businessId = req.user.businessId;
    const { partyName, amount, paymentMode, referenceNumber, notes, date } = req.body;

    const updateData = {};
    if (partyName !== undefined) updateData.partyName = partyName;
    if (amount !== undefined && amount !== '') updateData.amount = Number(amount);
    if (paymentMode) updateData.paymentMode = paymentMode;
    if (referenceNumber !== undefined) updateData.referenceNumber = referenceNumber;
    if (notes !== undefined) updateData.notes = notes;
    if (date) updateData.date = new Date(date);

    if (Object.keys(updateData).length === 0) {
      throw new ApiError(400, 'At least one field is required to update the payment');
    }

    const payment = await Payment.findOneAndUpdate(
      { _id: id, businessId },
      updateData,
      { new: true }
    );

    if (!payment) {
      throw new ApiError(404, 'Payment record not found');
    }

    res.status(200).json(new ApiResponse(200, { payment }, 'Payment updated successfully'));
  } catch (error) { next(error); }
};

export const deletePayment = async (req, res, next) => {
  try {
    if (!['admin', 'superAdmin'].includes(req.user.role)) {
      throw new ApiError(403, 'Only admin users can delete payments and receipts');
    }

    const { id } = req.params;
    const businessId = req.user.businessId;

    const payment = await Payment.findOneAndDelete({ _id: id, businessId });
    if (!payment) {
      throw new ApiError(404, 'Payment record not found');
    }

    res.status(200).json(new ApiResponse(200, {}, 'Payment deleted successfully'));
  } catch (error) { next(error); }
};