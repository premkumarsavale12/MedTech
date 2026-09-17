import { processPayment } from '../services/paymentService.js';
import Payment from '../models/Payment.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

export const createPayment = async (req, res, next) => {
  try {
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
      .populate('createdBy', 'name')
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
