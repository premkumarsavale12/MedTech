import {
  processPurchase, processPurchaseReturn, updatePurchase as updatePurchaseService,
  cancelPurchase as cancelPurchaseService
} from '../services/purchaseService.js';
import Purchase from '../models/Purchase.js';
import PurchaseReturn from '../models/PurchaseReturn.js';
import Business from '../models/Business.js';
import User from '../models/User.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { logAudit } from '../utils/auditLogger.js';

export const createPurchase = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    if (!businessId) throw new ApiError(400, 'User is not linked to a business');

    const business = await Business.findById(businessId);
    const prefix = business?.invoicePrefix ? business.invoicePrefix.replace('INV', 'PUR') : 'PUR-';

    const purchase = await processPurchase({
      businessId,
      userId: req.user._id,
      purchaseData: req.body,
      prefix
    });

    const baseUrl = `${req.protocol || 'http'}://${req.get('host') || 'localhost:5173'}`;
    const qrValue = `${baseUrl}/purchases/${purchase._id}`;
    purchase.qrCodeUrl = qrValue;
    purchase.signedQRCode = qrValue;
    await purchase.save();

    await logAudit({
      businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'CREATE_PURCHASE',
      module: 'Purchases',
      details: `Recorded purchase ${purchase.purchaseNumber} (₹${purchase.grandTotal})`,
      ipAddress: req.ip
    });

    res.status(201).json(new ApiResponse(201, { purchase }, `Purchase ${purchase.purchaseNumber} recorded successfully`));
  } catch (error) { next(error); }
};

export const getPurchases = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { page = 1, limit = 15, search, status, from, to } = req.query;

    const query = { businessId };
    if (search) {
      query.$or = [
        { purchaseNumber: { $regex: search, $options: 'i' } },
        { supplierName: { $regex: search, $options: 'i' } },
        { supplierInvoiceNumber: { $regex: search, $options: 'i' } }
      ];
    }
    if (status) query.paymentStatus = status;
    if (from || to) {
      query.purchaseDate = {};
      if (from) query.purchaseDate.$gte = new Date(from);
      if (to) query.purchaseDate.$lte = new Date(to);
    }

    const purchases = await Purchase.find(query)
      .populate('supplierId', 'name mobile')
      .populate({ path: 'createdBy', select: 'name', model: User })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const count = await Purchase.countDocuments(query);

    res.status(200).json(new ApiResponse(200, {
      purchases,
      totalPages: Math.ceil(count / limit),
      currentPage: parseInt(page),
      totalPurchases: count
    }, 'Purchases retrieved'));
  } catch (error) { next(error); }
};

export const getPurchaseById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const businessId = req.user.businessId;
    const purchase = await Purchase.findOne({ _id: id, businessId })
      .populate('supplierId', 'name mobile email address gstin')
      .populate({ path: 'createdBy', select: 'name', model: User });

    if (!purchase) throw new ApiError(404, 'Purchase not found');
    res.status(200).json(new ApiResponse(200, { purchase }, 'Purchase retrieved'));
  } catch (error) { next(error); }
};

export const updatePurchase = async (req, res, next) => {
  try {
    const purchase = await updatePurchaseService({
      purchaseId: req.params.id,
      businessId: req.user.businessId,
      userId: req.user._id,
      purchaseData: req.body
    });
    await logAudit({
      businessId: req.user.businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'UPDATE_PURCHASE',
      module: 'Purchases',
      details: `Updated purchase ${purchase.purchaseNumber}`,
      ipAddress: req.ip
    });

    res.status(200).json(new ApiResponse(200, { purchase }, `Purchase ${purchase.purchaseNumber} updated successfully`));
  } catch (error) { next(error); }
};

export const cancelPurchase = async (req, res, next) => {
  try {
    const purchase = await cancelPurchaseService({
      purchaseId: req.params.id,
      businessId: req.user.businessId,
      userId: req.user._id
    });
    await logAudit({
      businessId: req.user.businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'CANCEL_PURCHASE',
      module: 'Purchases',
      details: `Cancelled purchase ${purchase.purchaseNumber}`,
      ipAddress: req.ip
    });

    res.status(200).json(new ApiResponse(200, { purchase }, `Purchase ${purchase.purchaseNumber} cancelled`));
  } catch (error) { next(error); }
};

export const createPurchaseReturn = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const purchaseReturn = await processPurchaseReturn({
      businessId,
      userId: req.user._id,
      returnData: req.body
    });

    res.status(201).json(new ApiResponse(201, { purchaseReturn }, `Purchase return ${purchaseReturn.returnNumber} processed`));
  } catch (error) { next(error); }
};

export const getPurchaseReturns = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { page = 1, limit = 15 } = req.query;

    const returns = await PurchaseReturn.find({ businessId })
      .populate('supplierId', 'name')
      .populate({ path: 'createdBy', select: 'name', model: User })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const count = await PurchaseReturn.countDocuments({ businessId });

    res.status(200).json(new ApiResponse(200, {
      returns,
      totalPages: Math.ceil(count / limit)
    }, 'Purchase returns retrieved'));
  } catch (error) { next(error); }
};