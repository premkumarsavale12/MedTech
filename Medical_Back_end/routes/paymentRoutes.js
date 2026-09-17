import { Router } from 'express';
import { createPayment, getPayments } from '../controllers/paymentController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(verifyJWT);

router.post('/', createPayment);
router.get('/', getPayments);

export default router;
