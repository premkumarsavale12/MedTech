import { processSale, updateSale as updateSaleService } from '../services/salesService.js';
import Sale from '../models/Sale.js';
import Product from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';
import Business from '../models/Business.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import mongoose from 'mongoose';

// Create Sale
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
      .populate('createdBy', 'name');

    const baseUrl = `${req.protocol || 'http'}://${req.get('host') || 'localhost:5173'}`;
    const qrValue = `${baseUrl}/sales/${sale._id}`;
    populatedSale.signedQRCode = qrValue;
    await populatedSale.save();

    res.status(201).json(new ApiResponse(201, { sale: populatedSale }, `Invoice ${sale.invoiceNumber} created successfully`));
  } catch (error) {
    next(error);
  }
};

// Update an active sale and reconcile its stock transactionally.
export const updateSale = async (req, res, next) => {
  try {
    const sale = await updateSaleService({
      saleId: req.params.id,
      businessId: req.user.businessId,
      userId: req.user._id,
      cartData: req.body
    });

    const populatedSale = await Sale.findById(sale._id).populate('createdBy', 'name');
    res.status(200).json(new ApiResponse(200, { sale: populatedSale }, `Invoice ${sale.invoiceNumber} updated successfully`));
  } catch (error) {
    next(error);
  }
};

// Get all sales with search & pagination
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
      .populate('createdBy', 'name')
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

// Get single sale by ID
export const getSaleById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const businessId = req.user.businessId;
    const sale = await Sale.findOne({ _id: id, businessId })
      .populate('createdBy', 'name');

    if (!sale) throw new ApiError(404, 'Sale not found');
    res.status(200).json(new ApiResponse(200, { sale }, 'Sale retrieved'));
  } catch (error) {
    next(error);
  }
};

// Get a sale for the public invoice QR page
export const getPublicSaleById = async (req, res, next) => {
  try {
    const sale = await Sale.findById(req.params.id)
      .select('-businessId -createdBy')
      .lean();

    if (!sale) throw new ApiError(404, 'Sale not found');
    res.status(200).json(new ApiResponse(200, { sale }, 'Sale retrieved'));
  } catch (error) {
    next(error);
  }
};

// Cancel sale + reverse stock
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

    // Reverse stock for each item
    for (const item of sale.items) {
      const product = await Product.findById(item.productId).session(session);
      if (product) {
        const previousStock = product.currentStock;
        const newStock = previousStock + item.quantity;
        product.currentStock = newStock;
        await product.save({ session });

        await StockMovement.create([{
          businessId,
          productId: item.productId,
          type: 'RETURN',
          quantity: item.quantity,
          previousStock,
          newStock,
          reference: sale.invoiceNumber,
          notes: `Cancelled invoice ${sale.invoiceNumber}`,
          performedBy: req.user._id
        }], { session });
      }
    }

    sale.status = 'cancelled';
    sale.paymentStatus = 'cancelled';
    sale.cancelledAt = new Date();
    sale.cancelledBy = req.user._id;
    sale.cancelReason = cancelReason || 'No reason provided';
    await sale.save({ session });

    await session.commitTransaction();
    session.endSession();

    res.status(200).json(new ApiResponse(200, { sale }, 'Invoice cancelled and stock restored'));
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    next(error);
  }
};

// Hold invoice
export const holdInvoice = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const cartData = req.body;

    const held = await Sale.create({
      businessId,
      invoiceNumber: `HOLD-${Date.now()}`,
      ...cartData,
      status: 'on_hold',
      grandTotal: cartData.grandTotal || 0,
      createdBy: req.user._id
    });

    res.status(201).json(new ApiResponse(201, { sale: held }, 'Invoice held successfully'));
  } catch (error) {
    next(error);
  }
};

// Get held invoices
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

// Product search for POS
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
      .limit(20)
      .sort({ name: 1 })
      .select('name sku barcode sellingPrice purchasePrice mrp gstRate currentStock unitId');

    res.status(200).json(new ApiResponse(200, { products }, 'Products found'));
  } catch (error) {
    next(error);
  }
};

// Create Sales Return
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

// Get Sales Returns
export const getSalesReturns = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { page = 1, limit = 15 } = req.query;
    const { default: SalesReturn } = await import('../models/SalesReturn.js');
    const returns = await SalesReturn.find({ businessId })
      .populate('createdBy', 'name')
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
