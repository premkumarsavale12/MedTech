import { Router } from 'express';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import {
  dailySalesReport,
  monthlySalesReport,
  salesByProductReport,
  salesByCustomerReport,
  profitReport,
  stockSummaryReport,
  stockValuationReport,
  lowStockReport,
  outOfStockReport,
  expiryReport,
  stockMovementReport,
  customerReceivablesReport,
  paymentByModeReport,
  salesGSTReport,
  taxSummaryReport
} from '../controllers/reportsController.js';

const router = Router();
router.use(verifyJWT);

// Sales Reports
router.get('/sales/daily', dailySalesReport);
router.get('/sales/monthly', monthlySalesReport);
router.get('/sales/by-product', salesByProductReport);
router.get('/sales/by-customer', salesByCustomerReport);
router.get('/sales/profit', profitReport);

// Inventory Reports
router.get('/inventory/stock-summary', stockSummaryReport);
router.get('/inventory/valuation', stockValuationReport);
router.get('/inventory/low-stock', lowStockReport);
router.get('/inventory/out-of-stock', outOfStockReport);
router.get('/inventory/expiry', expiryReport);
router.get('/inventory/stock-movement', stockMovementReport);

// Payment Reports
router.get('/payments/receivables', customerReceivablesReport);
router.get('/payments/by-mode', paymentByModeReport);

// GST Reports
router.get('/gst/sales-gst', salesGSTReport);
router.get('/gst/tax-summary', taxSummaryReport);

export default router;
