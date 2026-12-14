import { Router } from 'express';
import { createPayment, getPayments, updatePayment, deletePayment } from '../controllers/paymentController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant } from '../middlewares/tenantMiddleware.js';

const router = Router();
router.use(verifyJWT);
router.use(requireTenant);

router.post('/', createPayment);
router.get('/', getPayments);
router.put('/:id', updatePayment);
router.delete('/:id', deletePayment);

export default router;