import Customer from '../models/Customer.js';
import LedgerTransaction from '../models/LedgerTransaction.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

export const createCustomer = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const customer = await Customer.create({ ...req.body, businessId });
    res.status(201).json(new ApiResponse(201, { customer }, 'Customer created'));
  } catch (error) {
    next(error);
  }
};

export const getCustomers = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { search, page = 1, limit = 20 } = req.query;
    const query = { businessId };
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { mobile: { $regex: search, $options: 'i' } }
      ];
    }
    const customers = await Customer.find(query)
      .limit(limit * 1).skip((page - 1) * limit).sort({ createdAt: -1 });
    const count = await Customer.countDocuments(query);
    res.status(200).json(new ApiResponse(200, { customers, totalPages: Math.ceil(count / limit), totalCustomers: count }, 'Customers retrieved'));
  } catch (error) {
    next(error);
  }
};

export const getCustomerById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const businessId = req.user.businessId;
    const customer = await Customer.findOne({ _id: id, businessId });
    if (!customer) throw new ApiError(404, 'Customer not found');
    res.status(200).json(new ApiResponse(200, { customer }, 'Customer retrieved'));
  } catch (error) {
    next(error);
  }
};

export const updateCustomer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const businessId = req.user.businessId;
    const { outstandingBalance, ...updateData } = req.body;
    const customer = await Customer.findOneAndUpdate({ _id: id, businessId }, updateData, { new: true });
    if (!customer) throw new ApiError(404, 'Customer not found');
    res.status(200).json(new ApiResponse(200, { customer }, 'Customer updated'));
  } catch (error) {
    next(error);
  }
};

export const deleteCustomer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const businessId = req.user.businessId;
    await Customer.findOneAndDelete({ _id: id, businessId });
    res.status(200).json(new ApiResponse(200, {}, 'Customer deleted'));
  } catch (error) {
    next(error);
  }
};

export const getCustomerLedger = async (req, res, next) => {
  try {
    const { id } = req.params;
    const businessId = req.user.businessId;
    const { page = 1, limit = 20 } = req.query;
    const transactions = await LedgerTransaction.find({ customerId: id, businessId })
      .limit(limit * 1).skip((page - 1) * limit).sort({ createdAt: -1 });
    const count = await LedgerTransaction.countDocuments({ customerId: id, businessId });
    res.status(200).json(new ApiResponse(200, { transactions, totalPages: Math.ceil(count / limit) }, 'Ledger retrieved'));
  } catch (error) {
    next(error);
  }
};
