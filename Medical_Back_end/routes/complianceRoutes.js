import { Router } from 'express';
import { generateEInvoice, generateEWayBill } from '../controllers/complianceController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant } from '../middlewares/tenantMiddleware.js';

const router = Router();
router.use(verifyJWT);
router.use(requireTenant);

router.post('/e-invoice', generateEInvoice);
router.post('/eway-bill', generateEWayBill);

export default router;