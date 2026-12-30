import { Router } from 'express';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant } from '../middlewares/tenantMiddleware.js';
import { verifyRole } from '../middlewares/roleMiddleware.js';
import {
  dailySalesReport,
  monthlySalesReport,
  salesByProductReport,
  salesByCustomerReport,
  profitReport,
  purchaseSummaryReport,
  purchasesBySupplierReport,
  purchasesByProductReport,
  purchaseReturnsReport,
  expenseSummaryReport,
  expensesByCategoryReport,
  stockSummaryReport,
  stockValuationReport,
  lowStockReport,
  outOfStockReport,
  expiryReport,
  stockMovementReport,
  customerReceivablesReport,
  paymentByModeReport,
  salesGSTReport,
  gstByRateSlabReport,
  inputTaxCreditReport,
  taxSummaryReport
} from '../controllers/reportsController.js';

const router = Router();
router.use(verifyJWT);
router.use(requireTenant);
router.use(verifyRole('admin', 'superAdmin', 'manager', 'accountant'));

// Sales Reports
router.get('/sales/daily', dailySalesReport);
router.get('/sales/monthly', monthlySalesReport);
router.get('/sales/by-product', salesByProductReport);
router.get('/sales/by-customer', salesByCustomerReport);
router.get('/sales/profit', profitReport);

// Purchase Reports
router.get('/purchases/summary', purchaseSummaryReport);
router.get('/purchases/by-supplier', purchasesBySupplierReport);
router.get('/purchases/by-product', purchasesByProductReport);
router.get('/purchases/returns', purchaseReturnsReport);

// Expense Reports
router.get('/expenses/summary', expenseSummaryReport);
router.get('/expenses/by-category', expensesByCategoryReport);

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
router.get('/gst/by-rate-slab', gstByRateSlabReport);
router.get('/gst/input-tax-credit', inputTaxCreditReport);
router.get('/gst/tax-summary', taxSummaryReport);

export default router;