import { Router } from 'express';
import {
  createPurchase, getPurchases, getPurchaseById,
  updatePurchase, cancelPurchase, createPurchaseReturn, getPurchaseReturns
} from '../controllers/purchaseController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant } from '../middlewares/tenantMiddleware.js';
import { verifyRole } from '../middlewares/roleMiddleware.js';

const router = Router();
router.use(verifyJWT);
router.use(requireTenant);

router.post('/returns', verifyRole('admin', 'superAdmin', 'manager', 'accountant'), createPurchaseReturn);
router.get('/returns', getPurchaseReturns);
router.put('/:id/cancel', verifyRole('admin', 'superAdmin', 'manager', 'accountant'), cancelPurchase);
router.post('/', verifyRole('admin', 'superAdmin', 'manager', 'accountant'), createPurchase);
router.get('/', getPurchases);
router.put('/:id', verifyRole('admin', 'superAdmin', 'manager', 'accountant'), updatePurchase);
router.get('/:id', getPurchaseById);

export default router;