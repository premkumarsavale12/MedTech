import { Router } from 'express';
import { 
  manualStockAdjustment, 
  getStockHistory, 
  getStockValuation 
} from '../controllers/inventoryController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant } from '../middlewares/tenantMiddleware.js';
import {
  allocateStock,
  createGodown,
  deleteGodown,
  getGodown,
  getGodownStock,
  listGodowns,
  listTransfers,
  transferStock,
  updateGodown
} from '../controllers/godownController.js';

const router = Router();

router.use(verifyJWT);
router.use(requireTenant);

router.post('/adjust', manualStockAdjustment);
router.get('/history', getStockHistory);
router.get('/valuation', getStockValuation);
router.get('/godowns', listGodowns);
router.post('/godowns', createGodown);
router.get('/godowns/:godownId/stock', getGodownStock);
router.post('/godowns/:godownId/stock/allocate', allocateStock);
router.get('/godowns/:godownId', getGodown);
router.patch('/godowns/:godownId', updateGodown);
router.put('/godowns/:godownId', updateGodown);
router.delete('/godowns/:godownId', deleteGodown);
router.get('/transfers', listTransfers);
router.post('/transfers', transferStock);

export default router;