import Sale from '../models/Sale.js';
import Purchase from '../models/Purchase.js';
import Expense from '../models/Expense.js';
import Supplier from '../models/Supplier.js';
import Product from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';
import { ApiResponse } from '../utils/apiResponse.js';
import mongoose from 'mongoose';

export const getDashboardStats = async (req, res, next) => {
  try {
    const businessId = new mongoose.Types.ObjectId(req.user.businessId);

    // Date bounds
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    // 1. Sales metrics
    const [todaySalesData] = await Sale.aggregate([
      { $match: { businessId, status: 'active', invoiceDate: { $gte: startOfToday, $lte: endOfToday } } },
      { $group: { _id: null, total: { $sum: '$grandTotal' }, count: { $sum: 1 } } }
    ]);

    const [monthSalesData] = await Sale.aggregate([
      { $match: { businessId, status: 'active', invoiceDate: { $gte: startOfMonth, $lte: endOfMonth } } },
      { $group: { _id: null, total: { $sum: '$grandTotal' }, count: { $sum: 1 } } }
    ]);

    // 2. Purchases metrics
    const [monthPurchaseData] = await Purchase.aggregate([
      { $match: { businessId, status: 'active', purchaseDate: { $gte: startOfMonth, $lte: endOfMonth } } },
      { $group: { _id: null, total: { $sum: '$grandTotal' }, count: { $sum: 1 } } }
    ]);

    // 3. Expenses metrics
    const [monthExpenseData] = await Expense.aggregate([
      { $match: { businessId, date: { $gte: startOfMonth, $lte: endOfMonth } } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    // 4. Receivables & Payables
    const [receivablesData] = await Sale.aggregate([
      { $match: { businessId, status: 'active', amountDue: { $gt: 0 } } },
      { $group: { _id: null, total: { $sum: '$amountDue' }, count: { $sum: 1 } } }
    ]);

    const [payablesData] = await Supplier.aggregate([
      { $match: { businessId, outstandingBalance: { $gt: 0 } } },
      { $group: { _id: null, total: { $sum: '$outstandingBalance' }, count: { $sum: 1 } } }
    ]);

    // 5. Inventory alerts
    const lowStockCount = await Product.countDocuments({
      businessId,
      $expr: { $and: [{ $lte: ['$currentStock', '$minimumStock'] }, { $gt: ['$currentStock', 0] }] }
    });

    const outOfStockCount = await Product.countDocuments({
      businessId,
      currentStock: { $lte: 0 }
    });

    const ninetyDays = new Date();
    ninetyDays.setDate(ninetyDays.getDate() + 90);
    const expiringCount = await Product.countDocuments({
      businessId,
      expiryDate: { $exists: true, $ne: null, $lte: ninetyDays }
    });

    const totalProductsCount = await Product.countDocuments({ businessId });

    // 6. Recent Sales
    const recentSales = await Sale.find({ businessId, status: 'active' })
      .select('invoiceNumber customerName grandTotal paymentStatus invoiceDate')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    // 7. Recent Stock Movements
    const recentMovements = await StockMovement.find({ businessId })
      .populate('productId', 'name sku')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    // 8. Current and previous calendar-year sales trend
    const startOfPreviousYear = new Date(now.getFullYear() - 1, 0, 1, 0, 0, 0);
    const startOfNextYear = new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0);

    const monthlySalesTrend = await Sale.aggregate([
      {
        $match: {
          businessId,
          status: 'active',
          invoiceDate: { $gte: startOfPreviousYear, $lt: startOfNextYear }
        }
      },
      {
        $group: {
          _id: { month: { $month: '$invoiceDate' }, year: { $year: '$invoiceDate' } },
          sales: { $sum: '$grandTotal' }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    const monthNames = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const salesByYearAndMonth = new Map(
      monthlySalesTrend.map(m => [
        `${m._id.year}-${m._id.month}`,
        Math.round(m.sales)
      ])
    );
    const chartData = monthNames.slice(1).map((name, index) => ({
      name,
      previousSales: salesByYearAndMonth.get(`${now.getFullYear() - 1}-${index + 1}`) || 0,
      sales: salesByYearAndMonth.get(`${now.getFullYear()}-${index + 1}`) || 0
    }));

    res.status(200).json(new ApiResponse(200, {
      stats: {
        todaySales: todaySalesData?.total || 0,
        todayInvoices: todaySalesData?.count || 0,
        monthSales: monthSalesData?.total || 0,
        monthInvoices: monthSalesData?.count || 0,
        monthPurchases: monthPurchaseData?.total || 0,
        monthExpenses: monthExpenseData?.total || 0,
        grossProfit: (monthSalesData?.total || 0) - (monthPurchaseData?.total || 0) - (monthExpenseData?.total || 0),
        totalReceivables: receivablesData?.total || 0,
        totalPayables: payablesData?.total || 0,
        lowStockCount,
        outOfStockCount,
        expiringCount,
        totalProductsCount
      },
      recentSales,
      recentMovements,
      chartData,
      chartYear: now.getFullYear(),
      previousChartYear: now.getFullYear() - 1
    }, 'Dashboard statistics loaded'));
  } catch (error) { next(error); }
};