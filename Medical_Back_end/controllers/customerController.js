import Customer from '../models/Customer.js';
import Sale from '../models/Sale.js';
import LedgerTransaction from '../models/LedgerTransaction.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const sanitizeCustomerFields = (body = {}) => {
  const fields = {};
  const textKeys = ['name', 'customerCode', 'mobile', 'email', 'address', 'city', 'state', 'pincode', 'gstin', 'doctorName', 'notes'];

  for (const key of textKeys) {
    if (Object.prototype.hasOwnProperty.call(body, key)) {
      const value = typeof body[key] === 'string' ? body[key].trim() : '';
      fields[key] = key === 'customerCode' ? (value || undefined) : value;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'status') && ['active', 'inactive'].includes(body.status)) {
    fields.status = body.status;
  }

  return fields;
};

export const createCustomer = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    if (!businessId) throw new ApiError(400, 'User is not linked to a business');

    const data = sanitizeCustomerFields(req.body);
    if (!data.name) throw new ApiError(400, 'Customer name is required');

    if (data.mobile) {
      const existingByMobile = await Customer.findOne({ businessId, mobile: data.mobile });
      if (existingByMobile) {
        throw new ApiError(400, `Customer "${existingByMobile.name}" already exists with mobile ${data.mobile}`);
      }
    }

    const customer = await Customer.create({
      ...data,
      businessId
    });

    res.status(201).json(new ApiResponse(201, { customer }, 'Customer created successfully'));
  } catch (error) {
    next(error);
  }
};

export const getCustomers = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { search, hasDue, status, page = 1, limit = 20 } = req.query;

    const query = { businessId };
    if (status && ['active', 'inactive'].includes(status)) {
      query.status = status;
    }
    if (hasDue === 'true') {
      query.outstandingBalance = { $gt: 0 };
    }
    if (search?.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [
        { name: regex },
        { mobile: regex },
        { email: regex },
        { gstin: regex },
        { customerCode: regex }
      ];
    }

    const parsedLimit = Math.max(1, Number(limit) || 20);
    const parsedPage = Math.max(1, Number(page) || 1);

    const [customers, count] = await Promise.all([
      Customer.find(query)
        .limit(parsedLimit)
        .skip((parsedPage - 1) * parsedLimit)
        .sort({ createdAt: -1 }),
      Customer.countDocuments(query)
    ]);

    res.status(200).json(new ApiResponse(200, {
      customers,
      totalPages: Math.max(1, Math.ceil(count / parsedLimit)),
      currentPage: parsedPage,
      totalCustomers: count
    }, 'Customers retrieved'));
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

    const customer = await Customer.findOne({ _id: id, businessId });
    if (!customer) throw new ApiError(404, 'Customer not found');

    const updateData = sanitizeCustomerFields(req.body);
    if (Object.prototype.hasOwnProperty.call(updateData, 'name') && !updateData.name) {
      throw new ApiError(400, 'Customer name is required');
    }

    if (updateData.mobile && updateData.mobile !== customer.mobile) {
      const existingByMobile = await Customer.findOne({
        _id: { $ne: id },
        businessId,
        mobile: updateData.mobile
      });
      if (existingByMobile) {
        throw new ApiError(400, `Another customer "${existingByMobile.name}" already uses mobile ${updateData.mobile}`);
      }
    }

    Object.assign(customer, updateData);
    await customer.save();

    res.status(200).json(new ApiResponse(200, { customer }, 'Customer updated successfully'));
  } catch (error) {
    next(error);
  }
};

export const deleteCustomer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const businessId = req.user.businessId;

    const customer = await Customer.findOne({ _id: id, businessId });
    if (!customer) throw new ApiError(404, 'Customer not found');

    if ((customer.outstandingBalance || 0) > 0) {
      throw new ApiError(400, 'Cannot delete customer with an outstanding balance');
    }

    const hasSales = await Sale.exists({
      businessId,
      customerId: id,
      status: { $ne: 'cancelled' }
    });
    if (hasSales) {
      throw new ApiError(400, 'Cannot delete customer with linked sales invoices');
    }

    await Customer.deleteOne({ _id: id, businessId });
    res.status(200).json(new ApiResponse(200, {}, 'Customer deleted successfully'));
  } catch (error) {
    next(error);
  }
};

export const getCustomerLedger = async (req, res, next) => {
  try {
    const { id } = req.params;
    const businessId = req.user.businessId;
    const { page = 1, limit = 20 } = req.query;

    const customer = await Customer.findOne({ _id: id, businessId });
    if (!customer) throw new ApiError(404, 'Customer not found');

    const ledgerQuery = {
      businessId,
      $or: [
        { customerId: id },
        { partyId: id, partyType: 'Customer' }
      ]
    };

    const parsedLimit = Math.max(1, Number(limit) || 20);
    const parsedPage = Math.max(1, Number(page) || 1);

    const [transactions, count, allSalesSummary] = await Promise.all([
      LedgerTransaction.find(ledgerQuery)
        .limit(parsedLimit)
        .skip((parsedPage - 1) * parsedLimit)
        .sort({ createdAt: -1 }),
      LedgerTransaction.countDocuments(ledgerQuery),
      Sale.aggregate([
        { $match: { businessId: customer.businessId, customerId: customer._id, status: { $ne: 'cancelled' } } },
        {
          $group: {
            _id: null,
            invoiceCount: { $sum: 1 },
            totalBilled: { $sum: '$grandTotal' },
            totalPaid: { $sum: '$amountPaid' }
          }
        }
      ])
    ]);

    const stats = allSalesSummary[0] || { invoiceCount: 0, totalBilled: 0, totalPaid: 0 };

    res.status(200).json(new ApiResponse(200, {
      customer,
      transactions,
      summary: {
        invoiceCount: stats.invoiceCount || 0,
        totalBilled: Number((stats.totalBilled || 0).toFixed(2)),
        totalPaid: Number((stats.totalPaid || 0).toFixed(2)),
        outstandingBalance: Number((customer.outstandingBalance || 0).toFixed(2))
      },
      totalPages: Math.max(1, Math.ceil(count / parsedLimit)),
      totalTransactions: count
    }, 'Customer ledger retrieved'));
  } catch (error) {
    next(error);
  }
};
