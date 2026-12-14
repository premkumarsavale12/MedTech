import { Router } from 'express';
import { getDashboardStats } from '../controllers/dashboardController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant } from '../middlewares/tenantMiddleware.js';

const router = Router();
router.use(verifyJWT);
router.use(requireTenant);

router.get('/stats', getDashboardStats);

export default router;