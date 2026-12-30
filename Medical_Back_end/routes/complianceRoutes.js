import { Router } from 'express';
import {
  getComplianceStatus,
  generateEInvoice,
  cancelEInvoice,
  generateEWayBill,
  cancelEWayBill
} from '../controllers/complianceController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant } from '../middlewares/tenantMiddleware.js';
import { verifyRole } from '../middlewares/roleMiddleware.js';

const router = Router();
router.use(verifyJWT);
router.use(requireTenant);
router.use(verifyRole('admin', 'superAdmin', 'manager', 'accountant'));

router.get('/status', getComplianceStatus);
router.post('/e-invoice', generateEInvoice);
router.post('/e-invoice/cancel', cancelEInvoice);
router.post('/eway-bill', generateEWayBill);
router.post('/eway-bill/cancel', cancelEWayBill);

export default router;
