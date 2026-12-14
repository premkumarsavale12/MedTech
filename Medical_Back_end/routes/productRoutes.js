import { Router } from 'express';
import { 
  createProduct, 
  getProducts, 
  updateProduct, 
  deleteProduct, 
  getProductById,
  exportProductsCsv,
  downloadProductTemplate,
  importProductsCsv
} from '../controllers/productController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant } from '../middlewares/tenantMiddleware.js';
import { csvUpload } from '../middlewares/uploadMiddleware.js';

const router = Router();
router.use(verifyJWT);
router.use(requireTenant);
router.get('/export/csv', exportProductsCsv);
router.get('/template/csv', downloadProductTemplate);
router.post('/import/csv', csvUpload.single('file'), importProductsCsv);

router.post('/', createProduct);
router.get('/', getProducts);
router.get('/:id', getProductById);
router.put('/:id', updateProduct);
router.delete('/:id', deleteProduct);
export default router;