import Sale from '../models/Sale.js';
import Purchase from '../models/Purchase.js';
import PurchaseReturn from '../models/PurchaseReturn.js';
import Expense from '../models/Expense.js';
import Product from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';
import User from '../models/User.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import mongoose from 'mongoose';

const getDateRange = (from, to) => {
  const start = from ? new Date(from) : new Date(new Date().setDate(1));
  start.setHours(0, 0, 0, 0);
  const end = to ? new Date(to) : new Date();
  end.setHours(23, 59, 59, 999);
  return { start, end };
};

export const dailySalesReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { from, to } = req.query;
    const { start, end } = getDateRange(from, to);

    const data = await Sale.aggregate([
      {
        $match: {
          businessId,
          status: 'active',
          invoiceDate: { $gte: start, $lte: end }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$invoiceDate' } },
          totalInvoices: { $sum: 1 },
          totalSales: { $sum: '$grandTotal' },
          totalTax: { $sum: '$totalTax' },
          totalDiscount: { $sum: '$totalDiscount' },
          amountPaid: { $sum: '$amountPaid' },
          amountDue: { $sum: '$amountDue' }
        }
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          date: '$_id',
          totalInvoices: 1,
          totalSales: { $round: ['$totalSales', 2] },
          totalTax: { $round: ['$totalTax', 2] },
          totalDiscount: { $round: ['$totalDiscount', 2] },
          amountPaid: { $round: ['$amountPaid', 2] },
          amountDue: { $round: ['$amountDue', 2] },
          _id: 0
        }
      }
    ]);

    res.status(200).json(new ApiResponse(200, { data }, 'Daily sales report'));
  } catch (error) { next(error); }
};

export const monthlySalesReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { year = new Date().getFullYear() } = req.query;

    const data = await Sale.aggregate([
      {
        $match: {
          businessId,
          status: 'active',
          invoiceDate: {
            $gte: new Date(`${year}-01-01`),
            $lte: new Date(`${year}-12-31T23:59:59`)
          }
        }
      },
      {
        $group: {
          _id: { month: { $month: '$invoiceDate' }, year: { $year: '$invoiceDate' } },
          totalInvoices: { $sum: 1 },
          totalSales: { $sum: '$grandTotal' },
          totalTax: { $sum: '$totalTax' },
          totalDiscount: { $sum: '$totalDiscount' },
          amountPaid: { $sum: '$amountPaid' },
          amountDue: { $sum: '$amountDue' }
        }
      },
      { $sort: { '_id.month': 1 } },
      {
        $project: {
          month: {
            $let: {
              vars: {
                months: ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
              },
              in: { $arrayElemAt: ['$$months', '$_id.month'] }
            }
          },
          monthNum: '$_id.month',
          year: '$_id.year',
          totalInvoices: 1,
          totalSales: { $round: ['$totalSales', 2] },
          totalTax: { $round: ['$totalTax', 2] },
          totalDiscount: { $round: ['$totalDiscount', 2] },
          amountPaid: { $round: ['$amountPaid', 2] },
          amountDue: { $round: ['$amountDue', 2] },
          _id: 0
        }
      }
    ]);

    res.status(200).json(new ApiResponse(200, { data }, 'Monthly sales report'));
  } catch (error) { next(error); }
};

// ── Sales by Product ─────────────────────────────────────────────────────────
export const salesByProductReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { from, to, search } = req.query;
    const { start, end } = getDateRange(from, to);

    const data = await Sale.aggregate([
      { $match: { businessId, status: 'active', invoiceDate: { $gte: start, $lte: end } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.productId',
          productName: { $first: '$items.name' },
          sku: { $first: '$items.sku' },
          totalQtySold: { $sum: '$items.quantity' },
          totalRevenue: { $sum: '$items.total' },
          totalTax: { $sum: '$items.totalTax' },
          totalDiscount: { $sum: '$items.discountAmount' },
          avgRate: { $avg: '$items.rate' }
        }
      },
      ...(search ? [{ $match: { productName: { $regex: search, $options: 'i' } } }] : []),
      { $sort: { totalRevenue: -1 } },
      {
        $project: {
          productId: '$_id',
          productName: 1,
          sku: 1,
          totalQtySold: 1,
          totalRevenue: { $round: ['$totalRevenue', 2] },
          totalTax: { $round: ['$totalTax', 2] },
          totalDiscount: { $round: ['$totalDiscount', 2] },
          avgRate: { $round: ['$avgRate', 2] },
          _id: 0
        }
      }
    ]);

    res.status(200).json(new ApiResponse(200, { data }, 'Sales by product report'));
  } catch (error) { next(error); }
};

// ── Sales by Customer ────────────────────────────────────────────────────────
export const salesByCustomerReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { from, to, search } = req.query;
    const { start, end } = getDateRange(from, to);

    const data = await Sale.aggregate([
      { $match: { businessId, status: 'active', invoiceDate: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: '$customerId',
          customerName: { $first: '$customerName' },
          totalInvoices: { $sum: 1 },
          totalAmount: { $sum: '$grandTotal' },
          totalPaid: { $sum: '$amountPaid' },
          totalDue: { $sum: '$amountDue' },
          totalDiscount: { $sum: '$totalDiscount' }
        }
      },
      ...(search ? [{ $match: { customerName: { $regex: search, $options: 'i' } } }] : []),
      { $sort: { totalAmount: -1 } },
      {
        $project: {
          customerId: '$_id',
          customerName: 1,
          totalInvoices: 1,
          totalAmount: { $round: ['$totalAmount', 2] },
          totalPaid: { $round: ['$totalPaid', 2] },
          totalDue: { $round: ['$totalDue', 2] },
          totalDiscount: { $round: ['$totalDiscount', 2] },
          _id: 0
        }
      }
    ]);

    res.status(200).json(new ApiResponse(200, { data }, 'Sales by customer report'));
  } catch (error) { next(error); }
};

// ── Profit Report ────────────────────────────────────────────────────────────
export const profitReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { from, to } = req.query;
    const { start, end } = getDateRange(from, to);

    const data = await Sale.aggregate([
      { $match: { businessId, status: 'active', invoiceDate: { $gte: start, $lte: end } } },
      { $unwind: '$items' },
      {
        $lookup: {
          from: 'products',
          localField: 'items.productId',
          foreignField: '_id',
          as: 'product'
        }
      },
      { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$invoiceDate' } },
          revenue: { $sum: '$items.total' },
          costOfGoods: {
            $sum: { $multiply: ['$items.quantity', { $ifNull: ['$product.purchasePrice', 0] }] }
          },
          totalTax: { $sum: '$items.totalTax' },
          totalDiscount: { $sum: '$items.discountAmount' }
        }
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          date: '$_id',
          revenue: { $round: ['$revenue', 2] },
          costOfGoods: { $round: ['$costOfGoods', 2] },
          grossProfit: { $round: [{ $subtract: ['$revenue', '$costOfGoods'] }, 2] },
          totalTax: { $round: ['$totalTax', 2] },
          totalDiscount: { $round: ['$totalDiscount', 2] },
          _id: 0
        }
      }
    ]);

    res.status(200).json(new ApiResponse(200, { data }, 'Profit report'));
  } catch (error) { next(error); }
};

// ═══════════════════════════════════════════════════════════════════════════
// PURCHASE REPORTS
// ═══════════════════════════════════════════════════════════════════════════

// ── Purchase Summary ────────────────────────────────────────────────────────
export const purchaseSummaryReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { from, to } = req.query;
    const { start, end } = getDateRange(from, to);

    const data = await Purchase.aggregate([
      { $match: { businessId, status: 'active', purchaseDate: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$purchaseDate' } },
          totalPurchases: { $sum: 1 },
          totalAmount: { $sum: '$grandTotal' },
          totalTax: { $sum: '$totalTax' },
          totalDiscount: { $sum: '$totalDiscount' },
          amountPaid: { $sum: '$amountPaid' },
          amountDue: { $sum: '$amountDue' }
        }
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          date: '$_id',
          totalPurchases: 1,
          totalAmount: { $round: ['$totalAmount', 2] },
          totalTax: { $round: ['$totalTax', 2] },
          totalDiscount: { $round: ['$totalDiscount', 2] },
          amountPaid: { $round: ['$amountPaid', 2] },
          amountDue: { $round: ['$amountDue', 2] },
          _id: 0
        }
      }
    ]);

    res.status(200).json(new ApiResponse(200, { data }, 'Purchase summary report'));
  } catch (error) { next(error); }
};

// ── Purchases by Supplier ───────────────────────────────────────────────────
export const purchasesBySupplierReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { from, to, search } = req.query;
    const { start, end } = getDateRange(from, to);

    const data = await Purchase.aggregate([
      { $match: { businessId, status: 'active', purchaseDate: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: '$supplierId',
          supplierName: { $first: '$supplierName' },
          totalPurchases: { $sum: 1 },
          totalAmount: { $sum: '$grandTotal' },
          totalTax: { $sum: '$totalTax' },
          amountPaid: { $sum: '$amountPaid' },
          amountDue: { $sum: '$amountDue' }
        }
      },
      ...(search ? [{ $match: { supplierName: { $regex: search, $options: 'i' } } }] : []),
      { $sort: { totalAmount: -1 } },
      {
        $project: {
          supplierId: '$_id',
          supplierName: 1,
          totalPurchases: 1,
          totalAmount: { $round: ['$totalAmount', 2] },
          totalTax: { $round: ['$totalTax', 2] },
          amountPaid: { $round: ['$amountPaid', 2] },
          amountDue: { $round: ['$amountDue', 2] },
          _id: 0
        }
      }
    ]);

    res.status(200).json(new ApiResponse(200, { data }, 'Purchases by supplier report'));
  } catch (error) { next(error); }
};

// ── Purchases by Product ────────────────────────────────────────────────────
export const purchasesByProductReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { from, to, search } = req.query;
    const { start, end } = getDateRange(from, to);

    const data = await Purchase.aggregate([
      { $match: { businessId, status: 'active', purchaseDate: { $gte: start, $lte: end } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.productId',
          productName: { $first: '$items.name' },
          sku: { $first: '$items.sku' },
          totalQtyPurchased: { $sum: '$items.quantity' },
          totalAmount: { $sum: '$items.total' },
          totalTax: { $sum: '$items.totalTax' },
          totalDiscount: { $sum: '$items.discountAmount' },
          avgPurchasePrice: { $avg: '$items.purchasePrice' }
        }
      },
      ...(search ? [{ $match: { $or: [{ productName: { $regex: search, $options: 'i' } }, { sku: { $regex: search, $options: 'i' } }] } }] : []),
      { $sort: { totalAmount: -1 } },
      {
        $project: {
          productId: '$_id',
          productName: 1,
          sku: 1,
          totalQtyPurchased: 1,
          totalAmount: { $round: ['$totalAmount', 2] },
          totalTax: { $round: ['$totalTax', 2] },
          totalDiscount: { $round: ['$totalDiscount', 2] },
          avgPurchasePrice: { $round: ['$avgPurchasePrice', 2] },
          _id: 0
        }
      }
    ]);

    res.status(200).json(new ApiResponse(200, { data }, 'Purchases by product report'));
  } catch (error) { next(error); }
};

// ── Purchase Returns ─────────────────────────────────────────────────────────
export const purchaseReturnsReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { from, to, search } = req.query;
    const { start, end } = getDateRange(from, to);

    const data = await PurchaseReturn.aggregate([
      { $match: { businessId, returnDate: { $gte: start, $lte: end } } },
      ...(search ? [{ $match: { $or: [{ supplierName: { $regex: search, $options: 'i' } }, { returnNumber: { $regex: search, $options: 'i' } }] } }] : []),
      {
        $project: {
          returnNumber: 1,
          returnDate: { $dateToString: { format: '%Y-%m-%d', date: '$returnDate' } },
          supplierName: 1,
          grandTotal: { $round: ['$grandTotal', 2] },
          reason: { $ifNull: ['$reason', '-'] },
          _id: 0
        }
      },
      { $sort: { returnDate: -1 } }
    ]);

    res.status(200).json(new ApiResponse(200, { data }, 'Purchase returns report'));
  } catch (error) { next(error); }
};

// ═══════════════════════════════════════════════════════════════════════════
// EXPENSE REPORTS
// ═══════════════════════════════════════════════════════════════════════════

// ── Expense Summary ─────────────────────────────────────────────────────────
export const expenseSummaryReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { from, to, search } = req.query;
    const { start, end } = getDateRange(from, to);
    const match = { businessId, date: { $gte: start, $lte: end } };
    if (search) {
      match.$or = [
        { expenseNumber: { $regex: search, $options: 'i' } },
        { categoryName: { $regex: search, $options: 'i' } },
        { paymentMode: { $regex: search, $options: 'i' } }
      ];
    }

    const data = await Expense.aggregate([
      { $match: match },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
          totalExpenses: { $sum: 1 },
          totalAmount: { $sum: '$amount' }
        }
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          date: '$_id',
          totalExpenses: 1,
          totalAmount: { $round: ['$totalAmount', 2] },
          _id: 0
        }
      }
    ]);

    res.status(200).json(new ApiResponse(200, { data }, 'Expense summary report'));
  } catch (error) { next(error); }
};

// ── Expenses by Category ────────────────────────────────────────────────────
export const expensesByCategoryReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { from, to, search } = req.query;
    const { start, end } = getDateRange(from, to);
    const match = { businessId, date: { $gte: start, $lte: end } };
    if (search) match.categoryName = { $regex: search, $options: 'i' };

    const data = await Expense.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$categoryId',
          categoryName: { $first: '$categoryName' },
          totalExpenses: { $sum: 1 },
          totalAmount: { $sum: '$amount' }
        }
      },
      { $sort: { totalAmount: -1 } },
      {
        $project: {
          categoryId: '$_id',
          categoryName: 1,
          totalExpenses: 1,
          totalAmount: { $round: ['$totalAmount', 2] },
          _id: 0
        }
      }
    ]);

    res.status(200).json(new ApiResponse(200, { data }, 'Expenses by category report'));
  } catch (error) { next(error); }
};

// ═══════════════════════════════════════════════════════════════════════════
// INVENTORY REPORTS
// ═══════════════════════════════════════════════════════════════════════════

// ── Stock Summary ────────────────────────────────────────────────────────────
export const stockSummaryReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { search } = req.query;
    const query = { businessId };
    if (search) query.name = { $regex: search, $options: 'i' };

    const data = await Product.find(query)
      .populate('categoryId', 'name')
      .select('name sku barcode currentStock minimumStock purchasePrice sellingPrice categoryId')
      .sort({ name: 1 })
      .lean();

    const formatted = data.map(p => ({
      name: p.name,
      sku: p.sku,
      barcode: p.barcode || '-',
      category: p.categoryId?.name || '-',
      currentStock: p.currentStock,
      minimumStock: p.minimumStock,
      stockValue: parseFloat((p.currentStock * p.purchasePrice).toFixed(2)),
      status: p.currentStock <= 0 ? 'Out of Stock'
        : p.currentStock <= p.minimumStock ? 'Low Stock' : 'In Stock'
    }));

    res.status(200).json(new ApiResponse(200, { data: formatted }, 'Stock summary report'));
  } catch (error) { next(error); }
};

// ── Stock Valuation ──────────────────────────────────────────────────────────
export const stockValuationReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);

    const data = await Product.aggregate([
      { $match: { businessId, currentStock: { $gt: 0 } } },
      {
        $lookup: { from: 'categories', localField: 'categoryId', foreignField: '_id', as: 'cat' }
      },
      { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          name: 1,
          sku: 1,
          category: { $ifNull: ['$cat.name', 'Uncategorized'] },
          currentStock: 1,
          purchasePrice: 1,
          sellingPrice: 1,
          purchaseValue: { $round: [{ $multiply: ['$currentStock', '$purchasePrice'] }, 2] },
          sellingValue: { $round: [{ $multiply: ['$currentStock', '$sellingPrice'] }, 2] },
          potentialProfit: {
            $round: [{
              $multiply: ['$currentStock', { $subtract: ['$sellingPrice', '$purchasePrice'] }]
            }, 2]
          }
        }
      },
      { $sort: { purchaseValue: -1 } }
    ]);

    const totals = data.reduce((acc, p) => ({
      totalPurchaseValue: acc.totalPurchaseValue + p.purchaseValue,
      totalSellingValue: acc.totalSellingValue + p.sellingValue,
      totalPotentialProfit: acc.totalPotentialProfit + p.potentialProfit
    }), { totalPurchaseValue: 0, totalSellingValue: 0, totalPotentialProfit: 0 });

    res.status(200).json(new ApiResponse(200, { data, totals }, 'Stock valuation report'));
  } catch (error) { next(error); }
};

// ── Low Stock ─────────────────────────────────────────────────────────────────
export const lowStockReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const data = await Product.find({
      businessId,
      $expr: { $and: [{ $lte: ['$currentStock', '$minimumStock'] }, { $gt: ['$currentStock', 0] }] }
    }).populate('categoryId', 'name').select('name sku currentStock minimumStock categoryId').lean();

    res.status(200).json(new ApiResponse(200, { data }, 'Low stock report'));
  } catch (error) { next(error); }
};

// ── Out of Stock ──────────────────────────────────────────────────────────────
export const outOfStockReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const data = await Product.find({ businessId, currentStock: { $lte: 0 } })
      .populate('categoryId', 'name')
      .select('name sku currentStock minimumStock purchasePrice categoryId')
      .lean();

    res.status(200).json(new ApiResponse(200, { data }, 'Out of stock report'));
  } catch (error) { next(error); }
};

// ── Expiry Report ────────────────────────────────────────────────────────────
export const expiryReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { days = 90 } = req.query;
    const expiryLimit = new Date();
    expiryLimit.setDate(expiryLimit.getDate() + parseInt(days));

    const data = await Product.find({
      businessId,
      expiryDate: { $exists: true, $ne: null, $lte: expiryLimit }
    }).select('name sku currentStock expiryDate batchNumber').sort({ expiryDate: 1 }).lean();

    const formatted = data.map(p => ({
      name: p.name,
      sku: p.sku,
      currentStock: p.currentStock,
      expiryDate: p.expiryDate ? new Date(p.expiryDate).toLocaleDateString('en-IN') : '-',
      batchNumber: p.batchNumber?.join(', ') || '-',
      daysToExpiry: p.expiryDate
        ? Math.ceil((new Date(p.expiryDate) - new Date()) / (1000 * 60 * 60 * 24))
        : null,
      status: p.expiryDate && new Date(p.expiryDate) < new Date() ? 'Expired' : 'Expiring Soon'
    }));

    res.status(200).json(new ApiResponse(200, { data: formatted }, 'Expiry report'));
  } catch (error) { next(error); }
};

// ── Stock Movement ────────────────────────────────────────────────────────────
export const stockMovementReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { from, to, search, page = 1, limit = 50 } = req.query;
    const { start, end } = getDateRange(from, to);

    const matchStage = { businessId, createdAt: { $gte: start, $lte: end } };

    const data = await StockMovement.find(matchStage)
      .populate('productId', 'name sku')
      .populate({ path: 'performedBy', select: 'name', model: User })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 })
      .lean();

    const count = await StockMovement.countDocuments(matchStage);

    res.status(200).json(new ApiResponse(200, {
      data,
      totalPages: Math.ceil(count / limit),
      total: count
    }, 'Stock movement report'));
  } catch (error) { next(error); }
};

// ═══════════════════════════════════════════════════════════════════════════
// PAYMENT REPORTS
// ═══════════════════════════════════════════════════════════════════════════

// ── Customer Receivables ──────────────────────────────────────────────────────
export const customerReceivablesReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { search } = req.query;

    const data = await Sale.aggregate([
      { $match: { businessId, status: 'active', amountDue: { $gt: 0 } } },
      {
        $group: {
          _id: '$customerName',
          name: { $first: '$customerName' },
          mobile: { $first: '$customerMobile' },
          outstandingBalance: { $sum: '$amountDue' },
          totalInvoices: { $sum: 1 }
        }
      },
      ...(search ? [{ $match: { name: { $regex: search, $options: 'i' } } }] : []),
      { $sort: { outstandingBalance: -1 } },
      {
        $project: {
          name: 1,
          mobile: 1,
          outstandingBalance: { $round: ['$outstandingBalance', 2] },
          totalInvoices: 1,
          creditLimit: 0,
          email: '',
          _id: 0
        }
      }
    ]);

    const totalReceivable = data.reduce((sum, item) => sum + (Number(item.outstandingBalance) || 0), 0);

    res.status(200).json(new ApiResponse(200, {
      data,
      totalReceivable: parseFloat(totalReceivable.toFixed(2))
    }, 'Customer receivables report'));
  } catch (error) { next(error); }
};

// ── Payment by Mode ───────────────────────────────────────────────────────────
export const paymentByModeReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { from, to, mode } = req.query;
    const { start, end } = getDateRange(from, to);

    const data = await Sale.aggregate([
      { $match: { businessId, status: 'active', invoiceDate: { $gte: start, $lte: end } } },
      { $unwind: '$payments' },
      ...(mode ? [{ $match: { 'payments.mode': mode } }] : []),
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$invoiceDate' } },
            mode: '$payments.mode'
          },
          totalAmount: { $sum: '$payments.amount' },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.date': 1 } },
      {
        $project: {
          date: '$_id.date',
          mode: '$_id.mode',
          totalAmount: { $round: ['$totalAmount', 2] },
          count: 1,
          _id: 0
        }
      }
    ]);

    // Summary by mode
    const summary = await Sale.aggregate([
      { $match: { businessId, status: 'active', invoiceDate: { $gte: start, $lte: end } } },
      { $unwind: '$payments' },
      {
        $group: {
          _id: '$payments.mode',
          totalAmount: { $sum: '$payments.amount' },
          count: { $sum: 1 }
        }
      },
      { $project: { mode: '$_id', totalAmount: { $round: ['$totalAmount', 2] }, count: 1, _id: 0 } }
    ]);

    res.status(200).json(new ApiResponse(200, { data, summary }, 'Payment by mode report'));
  } catch (error) { next(error); }
};

// ═══════════════════════════════════════════════════════════════════════════
// GST REPORTS
// ═══════════════════════════════════════════════════════════════════════════

// ── Sales GST Report ─────────────────────────────────────────────────────────
export const salesGSTReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { from, to } = req.query;
    const { start, end } = getDateRange(from, to);

    const data = await Sale.aggregate([
      { $match: { businessId, status: 'active', invoiceDate: { $gte: start, $lte: end } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.gstRate',
          taxableAmount: { $sum: '$items.taxableAmount' },
          totalCgst: { $sum: '$items.cgst' },
          totalSgst: { $sum: '$items.sgst' },
          totalIgst: { $sum: '$items.igst' },
          totalCess: { $sum: '$items.cess' },
          totalTax: { $sum: '$items.totalTax' },
          invoiceCount: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          gstRate: '$_id',
          taxableAmount: { $round: ['$taxableAmount', 2] },
          totalCgst: { $round: ['$totalCgst', 2] },
          totalSgst: { $round: ['$totalSgst', 2] },
          totalIgst: { $round: ['$totalIgst', 2] },
          totalCess: { $round: ['$totalCess', 2] },
          totalTax: { $round: ['$totalTax', 2] },
          invoiceCount: 1,
          _id: 0
        }
      }
    ]);

    const totals = data.reduce((acc, r) => ({
      taxableAmount: acc.taxableAmount + r.taxableAmount,
      totalCgst: acc.totalCgst + r.totalCgst,
      totalSgst: acc.totalSgst + r.totalSgst,
      totalIgst: acc.totalIgst + r.totalIgst,
      totalCess: acc.totalCess + r.totalCess,
      totalTax: acc.totalTax + r.totalTax
    }), { taxableAmount: 0, totalCgst: 0, totalSgst: 0, totalIgst: 0, totalCess: 0, totalTax: 0 });

    res.status(200).json(new ApiResponse(200, { data, totals }, 'Sales GST report'));
  } catch (error) { next(error); }
};

// ── GST by rate slab ──────────────────────────────────────────────────────────
export const gstByRateSlabReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { from, to } = req.query;
    const { start, end } = getDateRange(from, to);
    const dateRange = { $gte: start, $lte: end };

    const [sales, purchases] = await Promise.all([
      Sale.aggregate([
        { $match: { businessId, status: 'active', invoiceDate: dateRange } },
        { $unwind: '$items' },
        {
          $group: {
            _id: { $ifNull: ['$items.gstRate', 0] },
            taxableSales: { $sum: { $ifNull: ['$items.taxableAmount', 0] } },
            outputCgst: { $sum: { $ifNull: ['$items.cgst', 0] } },
            outputSgst: { $sum: { $ifNull: ['$items.sgst', 0] } },
            outputIgst: { $sum: { $ifNull: ['$items.igst', 0] } },
            outputCess: { $sum: { $ifNull: ['$items.cess', 0] } },
            outputTax: { $sum: { $ifNull: ['$items.totalTax', 0] } }
          }
        }
      ]),
      Purchase.aggregate([
        { $match: { businessId, status: 'active', purchaseDate: dateRange } },
        { $unwind: '$items' },
        {
          $group: {
            _id: { $ifNull: ['$items.gstRate', 0] },
            taxablePurchases: { $sum: { $ifNull: ['$items.taxableAmount', 0] } },
            inputCgst: { $sum: { $ifNull: ['$items.cgst', 0] } },
            inputSgst: { $sum: { $ifNull: ['$items.sgst', 0] } },
            inputIgst: { $sum: { $ifNull: ['$items.igst', 0] } },
            inputTax: { $sum: { $ifNull: ['$items.totalTax', 0] } }
          }
        }
      ])
    ]);

    const slabs = new Map();
    const getSlab = rate => {
      if (!slabs.has(rate)) {
        slabs.set(rate, {
          gstRate: rate,
          taxableSales: 0, outputCgst: 0, outputSgst: 0, outputIgst: 0, outputCess: 0, outputTax: 0,
          taxablePurchases: 0, inputCgst: 0, inputSgst: 0, inputIgst: 0, inputTax: 0
        });
      }
      return slabs.get(rate);
    };
    sales.forEach(row => {
      const slab = getSlab(row._id);
      ['taxableSales', 'outputCgst', 'outputSgst', 'outputIgst', 'outputCess', 'outputTax']
        .forEach(key => { slab[key] += row[key] || 0; });
    });
    purchases.forEach(row => {
      const slab = getSlab(row._id);
      ['taxablePurchases', 'inputCgst', 'inputSgst', 'inputIgst', 'inputTax']
        .forEach(key => { slab[key] += row[key] || 0; });
    });

    const data = [...slabs.values()]
      .map(row => Object.fromEntries(Object.entries({
        ...row,
        netTax: row.outputTax - row.inputTax
      }).map(([key, value]) => [key, typeof value === 'number' ? parseFloat(value.toFixed(2)) : value])))
      .sort((a, b) => a.gstRate - b.gstRate);
    const totals = data.reduce((acc, row) => {
      Object.keys(acc).forEach(key => { acc[key] += row[key]; });
      return acc;
    }, {
      taxableSales: 0, outputCgst: 0, outputSgst: 0, outputIgst: 0, outputCess: 0, outputTax: 0,
      taxablePurchases: 0, inputCgst: 0, inputSgst: 0, inputIgst: 0, inputTax: 0, netTax: 0
    });
    Object.keys(totals).forEach(key => { totals[key] = parseFloat(totals[key].toFixed(2)); });

    res.status(200).json(new ApiResponse(200, { data, totals }, 'GST by rate slab report'));
  } catch (error) { next(error); }
};

// ── Purchase input tax credit ─────────────────────────────────────────────────
export const inputTaxCreditReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { from, to } = req.query;
    const { start, end } = getDateRange(from, to);

    const data = await Purchase.aggregate([
      { $match: { businessId, status: 'active', purchaseDate: { $gte: start, $lte: end } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: {
            purchaseId: '$_id',
            gstRate: { $ifNull: ['$items.gstRate', 0] }
          },
          purchaseNumber: { $first: '$purchaseNumber' },
          purchaseDate: { $first: '$purchaseDate' },
          supplierName: { $first: '$supplierName' },
          supplierGstin: { $first: '$supplierGstin' },
          taxableAmount: { $sum: { $ifNull: ['$items.taxableAmount', 0] } },
          cgst: { $sum: { $ifNull: ['$items.cgst', 0] } },
          sgst: { $sum: { $ifNull: ['$items.sgst', 0] } },
          igst: { $sum: { $ifNull: ['$items.igst', 0] } },
          inputTaxCredit: { $sum: { $ifNull: ['$items.totalTax', 0] } }
        }
      },
      { $sort: { purchaseDate: 1, purchaseNumber: 1, '_id.gstRate': 1 } },
      {
        $project: {
          _id: 0,
          purchaseNumber: 1,
          purchaseDate: 1,
          supplierName: 1,
          supplierGstin: 1,
          gstRate: '$_id.gstRate',
          taxableAmount: { $round: ['$taxableAmount', 2] },
          cgst: { $round: ['$cgst', 2] },
          sgst: { $round: ['$sgst', 2] },
          igst: { $round: ['$igst', 2] },
          inputTaxCredit: { $round: ['$inputTaxCredit', 2] }
        }
      }
    ]);

    const totals = data.reduce((acc, row) => {
      acc.taxableAmount += row.taxableAmount;
      acc.cgst += row.cgst;
      acc.sgst += row.sgst;
      acc.igst += row.igst;
      acc.inputTaxCredit += row.inputTaxCredit;
      return acc;
    }, {
      purchaseCount: new Set(data.map(row => row.purchaseNumber)).size,
      taxableAmount: 0, cgst: 0, sgst: 0, igst: 0, inputTaxCredit: 0
    });
    ['taxableAmount', 'cgst', 'sgst', 'igst', 'inputTaxCredit']
      .forEach(key => { totals[key] = parseFloat(totals[key].toFixed(2)); });

    res.status(200).json(new ApiResponse(200, { data, totals }, 'Purchase input tax credit report'));
  } catch (error) { next(error); }
};

// ── Tax Summary ───────────────────────────────────────────────────────────────
export const taxSummaryReport = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);
    const { from, to } = req.query;
    const { start, end } = getDateRange(from, to);

    const [salesData] = await Sale.aggregate([
      { $match: { businessId, status: 'active', invoiceDate: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: null,
          totalSales: { $sum: '$grandTotal' },
          taxableAmount: { $sum: '$taxableAmount' },
          outputCgst: { $sum: '$totalCgst' },
          outputSgst: { $sum: '$totalSgst' },
          outputIgst: { $sum: '$totalIgst' },
          outputCess: { $sum: '$totalCess' },
          outputTax: { $sum: '$totalTax' }
        }
      }
    ]);

    const summary = {
      totalSales: parseFloat((salesData?.totalSales || 0).toFixed(2)),
      taxableAmount: parseFloat((salesData?.taxableAmount || 0).toFixed(2)),
      outputCgst: parseFloat((salesData?.outputCgst || 0).toFixed(2)),
      outputSgst: parseFloat((salesData?.outputSgst || 0).toFixed(2)),
      outputIgst: parseFloat((salesData?.outputIgst || 0).toFixed(2)),
      outputCess: parseFloat((salesData?.outputCess || 0).toFixed(2)),
      totalOutputTax: parseFloat((salesData?.outputTax || 0).toFixed(2)),
      // Input tax would come from Purchase module (scaffolded for future)
      inputCgst: 0,
      inputSgst: 0,
      inputIgst: 0,
      netTaxPayable: parseFloat((salesData?.outputTax || 0).toFixed(2))
    };

    res.status(200).json(new ApiResponse(200, { summary }, 'Tax summary report'));
  } catch (error) { next(error); }
};