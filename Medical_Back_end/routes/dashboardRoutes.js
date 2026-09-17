import { Router } from 'express';
import { getDashboardStats } from '../controllers/dashboardController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(verifyJWT);

router.get('/stats', getDashboardStats);

export default router;
