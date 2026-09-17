import { Router } from 'express';
import {
  createPurchase, getPurchases, getPurchaseById,
  createPurchaseReturn, getPurchaseReturns
} from '../controllers/purchaseController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(verifyJWT);

router.post('/returns', createPurchaseReturn);
router.get('/returns', getPurchaseReturns);
router.post('/', createPurchase);
router.get('/', getPurchases);
router.get('/:id', getPurchaseById);

export default router;
