import { Router } from 'express';
import { 
  manualStockAdjustment, 
  getStockHistory, 
  getStockValuation 
} from '../controllers/inventoryController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(verifyJWT);

router.post('/adjust', manualStockAdjustment);
router.get('/history', getStockHistory);
router.get('/valuation', getStockValuation);

export default router;
