import { Router } from 'express';
import {
  createSale, updateSale, getSales, getSaleById, getPublicSaleById, cancelSale,
  holdInvoice, getHeldInvoices, searchProductsForPOS,
  createSalesReturn, getSalesReturns
} from '../controllers/salesController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant, requirePublicTenant } from '../middlewares/tenantMiddleware.js';

const router = Router();
router.get('/public/:id', requirePublicTenant, getPublicSaleById);
router.use(verifyJWT);
router.use(requireTenant);

router.get('/products/search', searchProductsForPOS);
router.get('/held', getHeldInvoices);
router.post('/hold', holdInvoice);
router.post('/returns', createSalesReturn);
router.get('/returns', getSalesReturns);
router.post('/', createSale);
router.put('/:id', updateSale);
router.get('/', getSales);
router.get('/:id', getSaleById);
router.put('/:id/cancel', cancelSale);

export default router;