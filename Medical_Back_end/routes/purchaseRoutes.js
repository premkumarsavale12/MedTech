import { Router } from 'express';
import {
  createPurchase, getPurchases, getPurchaseById,
  updatePurchase, cancelPurchase, createPurchaseReturn, getPurchaseReturns
} from '../controllers/purchaseController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant } from '../middlewares/tenantMiddleware.js';

const router = Router();
router.use(verifyJWT);
router.use(requireTenant);

router.post('/returns', createPurchaseReturn);
router.get('/returns', getPurchaseReturns);
router.put('/:id/cancel', cancelPurchase);
router.post('/', createPurchase);
router.get('/', getPurchases);
router.put('/:id', updatePurchase);
router.get('/:id', getPurchaseById);

export default router;