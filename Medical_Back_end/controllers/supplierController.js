import Supplier from '../models/Supplier.js';
import LedgerTransaction from '../models/LedgerTransaction.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

export const createSupplier = async (req, res, next) => {
  try {
    if (!['admin', 'superAdmin'].includes(req.user.role)) {
      throw new ApiError(403, 'Only admin users can create suppliers and vendors');
    }

    const businessId = req.user.businessId;

    if (!businessId) {
      throw new ApiError(400, 'User is not linked to a business');
    }

    const name = req.body?.name?.trim();
    if (!name) {
      throw new ApiError(400, 'Supplier name is required');
    }

    const supplierCode = req.body?.supplierCode?.trim();

    const supplier = await Supplier.create({
      ...req.body,
      businessId,
      name,
      supplierCode: supplierCode || undefined,
      companyName: req.body.companyName?.trim() || '',
      mobile: req.body.mobile?.trim() || '',
      email: req.body.email?.trim() || '',
      gstin: req.body.gstin?.trim() || '',
      address: req.body.address?.trim() || '',
      city: req.body.city?.trim() || '',
      state: req.body.state?.trim() || '',
      pincode: req.body.pincode?.trim() || ''
    });

    res.status(201).json(new ApiResponse(201, { supplier }, 'Supplier created successfully'));
  } catch (error) {
    next(error);
  }
};

export const getSuppliers = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { search, page = 1, limit = 20 } = req.query;
    const query = { businessId };
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { companyName: { $regex: search, $options: 'i' } },
        { mobile: { $regex: search, $options: 'i' } }
      ];
    }
    const suppliers = await Supplier.find(query)
      .limit(limit * 1).skip((page - 1) * limit).sort({ createdAt: -1 });
    const count = await Supplier.countDocuments(query);
    res.status(200).json(new ApiResponse(200, {
      suppliers,
      totalPages: Math.ceil(count / limit),
      totalSuppliers: count
    }, 'Suppliers retrieved'));
  } catch (error) { next(error); }
};

export const getSupplierById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const businessId = req.user.businessId;
    const supplier = await Supplier.findOne({ _id: id, businessId });
    if (!supplier) throw new ApiError(404, 'Supplier not found');
    res.status(200).json(new ApiResponse(200, { supplier }, 'Supplier retrieved'));
  } catch (error) { next(error); }
};

export const updateSupplier = async (req, res, next) => {
  try {
    if (!['admin', 'superAdmin'].includes(req.user.role)) {
      throw new ApiError(403, 'Only admin users can update suppliers and vendors');
    }

    const { id } = req.params;
    const businessId = req.user.businessId;
    const { outstandingBalance, ...updateData } = req.body;

    if (Object.prototype.hasOwnProperty.call(updateData, 'supplierCode')) {
      const supplierCode = updateData.supplierCode?.trim();
      updateData.supplierCode = supplierCode || undefined;
    }

    const supplier = await Supplier.findOneAndUpdate({ _id: id, businessId }, updateData, { new: true });
    if (!supplier) throw new ApiError(404, 'Supplier not found');
    res.status(200).json(new ApiResponse(200, { supplier }, 'Supplier updated'));
  } catch (error) { next(error); }
};

export const deleteSupplier = async (req, res, next) => {
  try {
    if (!['admin', 'superAdmin'].includes(req.user.role)) {
      throw new ApiError(403, 'Only admin users can delete suppliers and vendors');
    }

    const { id } = req.params;
    const businessId = req.user.businessId;
    const supplier = await Supplier.findOneAndDelete({ _id: id, businessId });
    if (!supplier) throw new ApiError(404, 'Supplier not found');
    res.status(200).json(new ApiResponse(200, {}, 'Supplier deleted'));
  } catch (error) { next(error); }
};

export const getSupplierLedger = async (req, res, next) => {
  try {
    const { id } = req.params;
    const businessId = req.user.businessId;
    const { page = 1, limit = 20 } = req.query;
    const transactions = await LedgerTransaction.find({
      businessId,
      $or: [{ supplierId: id }, { partyId: id }]
    }).limit(limit * 1).skip((page - 1) * limit).sort({ createdAt: -1 });

    const count = await LedgerTransaction.countDocuments({
      businessId,
      $or: [{ supplierId: id }, { partyId: id }]
    });

    res.status(200).json(new ApiResponse(200, {
      transactions,
      totalPages: Math.ceil(count / limit)
    }, 'Supplier ledger retrieved'));
  } catch (error) { next(error); }
};
