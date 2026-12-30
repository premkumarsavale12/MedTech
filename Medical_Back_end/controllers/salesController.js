import { processSale, updateSale as updateSaleService } from '../services/salesService.js';
import Sale from '../models/Sale.js';
import Product from '../models/Product.js';
import Business from '../models/Business.js';
import Customer from '../models/Customer.js';
import LedgerTransaction from '../models/LedgerTransaction.js';
import User from '../models/User.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { logAudit } from '../utils/auditLogger.js';
import mongoose from 'mongoose';
import { restoreGodownStock } from '../services/godownStockService.js';

export const createSale = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    if (!businessId) throw new ApiError(400, 'User is not linked to a business. Please setup your business first.');

    const business = await Business.findById(businessId);
    if (!business) throw new ApiError(404, 'Business not found');

    const sale = await processSale({
      businessId,
      userId: req.user._id,
      cartData: req.body,
      business
    });

    const populatedSale = await Sale.findById(sale._id)
      .populate({ path: 'createdBy', select: 'name', model: User });

    const baseUrl = `${req.protocol || 'http'}://${req.get('host') || 'localhost:5173'}`;
    const qrValue = `${baseUrl}/sales/${sale._id}`;
    populatedSale.signedQRCode = qrValue;
    await populatedSale.save();

    await logAudit({
      businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'CREATE_SALE',
      module: 'Sales',
      details: `Created invoice ${populatedSale.invoiceNumber} (₹${populatedSale.grandTotal})`,
      ipAddress: req.ip
    });

    res.status(201).json(new ApiResponse(201, { sale: populatedSale }, `Invoice ${sale.invoiceNumber} created successfully`));
  } catch (error) {
    next(error);
  }
};

export const updateSale = async (req, res, next) => {
  try {
    const sale = await updateSaleService({
      saleId: req.params.id,
      businessId: req.user.businessId,
      userId: req.user._id,
      cartData: req.body
    });

    const populatedSale = await Sale.findById(sale._id)
      .populate({ path: 'createdBy', select: 'name', model: User });
    await logAudit({
      businessId: req.user.businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'UPDATE_SALE',
      module: 'Sales',
      details: `Updated invoice ${populatedSale.invoiceNumber} (₹${populatedSale.grandTotal})`,
      ipAddress: req.ip
    });

    res.status(200).json(new ApiResponse(200, { sale: populatedSale }, `Invoice ${sale.invoiceNumber} updated successfully`));
  } catch (error) {
    next(error);
  }
};


export const getSales = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { page = 1, limit = 15, search, status, from, to } = req.query;

    const query = { businessId };

    if (status === 'returned') {
      query.status = 'returned';
    } else {
      query.status = { $nin: ['on_hold', 'returned'] };
      if (status) query.paymentStatus = status;
    }

    if (search) {
      query.$or = [
        { invoiceNumber: { $regex: search, $options: 'i' } },
        { customerName: { $regex: search, $options: 'i' } }
      ];
    }
    if (from || to) {
      query.invoiceDate = {};
      if (from) query.invoiceDate.$gte = new Date(from);
      if (to) query.invoiceDate.$lte = new Date(to);
    }

    const sales = await Sale.find(query)
      .populate({ path: 'createdBy', select: 'name', model: User })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const count = await Sale.countDocuments(query);

    res.status(200).json(new ApiResponse(200, {
      sales,
      totalPages: Math.ceil(count / limit),
      currentPage: parseInt(page),
      totalSales: count
    }, 'Sales retrieved'));
  } catch (error) {
    next(error);
  }
};

export const getSaleById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const businessId = req.user.businessId;
    const sale = await Sale.findOne({ _id: id, businessId })
      .populate({ path: 'createdBy', select: 'name', model: User })
      .populate({ path: 'customerId', select: 'name mobile email gstin address city state pincode' })
      .lean();

    if (!sale) throw new ApiError(404, 'Sale not found');
    const business = await Business.findById(businessId)
      .select('businessName medicalName mobile email address city state pincode gstin pan termsAndConditions logo signature')
      .lean();

    res.status(200).json(new ApiResponse(200, { sale, business: business || null }, 'Sale retrieved'));
  } catch (error) {
    next(error);
  }
};

export const getPublicSaleById = async (req, res, next) => {
  try {
    const sale = await Sale.findById(req.params.id)
      .populate({ path: 'customerId', select: 'name mobile email gstin address city state pincode' })
      .select('-createdBy')
      .lean();

    if (!sale) throw new ApiError(404, 'Sale not found');
    const business = sale.businessId
      ? await Business.findById(sale.businessId)
        .select('businessName medicalName mobile email address city state pincode gstin termsAndConditions logo signature')
        .lean()
      : null;
    delete sale.businessId;

    res.status(200).json(new ApiResponse(200, { sale, business: business || null }, 'Sale retrieved'));
  } catch (error) {
    next(error);
  }
};

export const cancelSale = async (req, res, next) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const { id } = req.params;
    const { cancelReason } = req.body;
    const businessId = req.user.businessId;

    const sale = await Sale.findOne({ _id: id, businessId }).session(session);
    if (!sale) throw new ApiError(404, 'Sale not found');
    if (sale.status === 'cancelled') throw new ApiError(400, 'Sale is already cancelled');
    if (!['active', 'on_hold'].includes(sale.status)) {
      throw new ApiError(400, 'Only active or held invoices can be cancelled');
    }

    if (sale.status === 'active') {
      for (const item of sale.items) {
        await restoreGodownStock({
          businessId,
          userId: req.user._id,
          productId: item.productId,
          quantity: item.quantity,
          allocations: item.stockAllocations,
          type: 'RETURN',
          reference: sale.invoiceNumber,
          notes: `Cancelled invoice ${sale.invoiceNumber}`,
          session
        });
      }
    }

    const wasActive = sale.status === 'active';
    const dueToReverse = wasActive ? Math.max(0, Number(sale.amountDue) || 0) : 0;

    sale.status = 'cancelled';
    sale.paymentStatus = 'cancelled';
    sale.cancelledAt = new Date();
    sale.cancelledBy = req.user._id;
    sale.cancelReason = cancelReason || 'No reason provided';
    await sale.save({ session });

    if (sale.customerId && dueToReverse > 0) {
      const customer = await Customer.findOne({ _id: sale.customerId, businessId }).session(session);
      if (customer) {
        const nextBalance = Math.max(0, parseFloat(((customer.outstandingBalance || 0) - dueToReverse).toFixed(2)));
        customer.outstandingBalance = nextBalance;
        await customer.save({ session });

        await LedgerTransaction.create([{
          businessId,
          partyType: 'Customer',
          partyId: customer._id,
          customerId: customer._id,
          type: 'RETURN',
          debit: 0,
          credit: dueToReverse,
          balance: nextBalance,
          referenceId: sale._id,
          referenceType: 'Sale',
          referenceNumber: sale.invoiceNumber,
          notes: `Cancelled Invoice ${sale.invoiceNumber}`,
          createdBy: req.user._id
        }], { session });
      }
    }

    await session.commitTransaction();
    session.endSession();

    await logAudit({
      businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'CANCEL_SALE',
      module: 'Sales',
      details: `Cancelled invoice ${sale.invoiceNumber}`,
      ipAddress: req.ip
    });

    res.status(200).json(new ApiResponse(200, { sale }, 'Invoice cancelled and stock restored'));
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    next(error);
  }
};

export const holdInvoice = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { heldInvoiceId, ...cartData } = req.body;
    if (heldInvoiceId) {
      const held = await Sale.findOne({ _id: heldInvoiceId, businessId, status: 'on_hold' });
      if (!held) throw new ApiError(404, 'Held invoice not found');
      Object.assign(held, cartData, {
        businessId,
        invoiceNumber: held.invoiceNumber,
        status: 'on_hold',
        payments: [],
        amountPaid: 0,
        amountDue: 0,
        paymentStatus: 'credit',
        createdBy: held.createdBy
      });
      await held.save();
      res.status(200).json(new ApiResponse(200, { sale: held }, 'Held invoice updated'));
      return;
    }

    const held = await Sale.create({
      ...cartData,
      businessId,
      invoiceNumber: `HOLD-${Date.now()}`,
      status: 'on_hold',
      grandTotal: cartData.grandTotal || 0,
      paymentStatus: 'credit',
      amountPaid: 0,
      amountDue: 0,
      payments: [],
      createdBy: req.user._id
    });

    res.status(201).json(new ApiResponse(201, { sale: held }, 'Invoice held successfully'));
  } catch (error) {
    next(error);
  }
};

export const getHeldInvoices = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const held = await Sale.find({ businessId, status: 'on_hold' })
      .sort({ createdAt: -1 });
    res.status(200).json(new ApiResponse(200, { held }, 'Held invoices retrieved'));
  } catch (error) {
    next(error);
  }
};

export const searchProductsForPOS = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { q } = req.query;

    const query = {
      businessId,
      currentStock: { $gt: 0 }
    };

    if (q?.trim()) {
      query.$or = [
        { name: { $regex: q.trim(), $options: 'i' } },
        { sku: { $regex: q.trim(), $options: 'i' } },
        { barcode: q.trim() } // Exact barcode match for scanner
      ];
    }

    const products = await Product.find(query)
      .populate('unitId', 'name shortName')
      .limit(20)
      .sort({ name: 1 })
      .select('name sku barcode sellingPrice purchasePrice mrp gstRate currentStock unitId');

    res.status(200).json(new ApiResponse(200, { products }, 'Products found'));
  } catch (error) {
    next(error);
  }
};

export const createSalesReturn = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { processSalesReturn } = await import('../services/returnService.js');
    const salesReturn = await processSalesReturn({
      businessId,
      userId: req.user._id,
      returnData: req.body
    });
    res.status(201).json(new ApiResponse(201, { salesReturn }, `Sales return ${salesReturn.returnNumber} processed`));
  } catch (error) { next(error); }
};

export const getSalesReturns = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { page = 1, limit = 15 } = req.query;
    const { default: SalesReturn } = await import('../models/SalesReturn.js');
    const returns = await SalesReturn.find({ businessId })
      .populate({ path: 'createdBy', select: 'name', model: User })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const count = await SalesReturn.countDocuments({ businessId });
    res.status(200).json(new ApiResponse(200, {
      returns,
      totalPages: Math.ceil(count / limit)
    }, 'Sales returns retrieved'));
  } catch (error) { next(error); }
};