import { Router } from 'express';
import {
  createOrUpdateBusiness,
  deleteBusiness,
  getBusiness,
  listBusinesses,
  selectBusiness,
} from '../controllers/businessController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { verifyRole } from '../middlewares/roleMiddleware.js';
import { upload } from '../middlewares/uploadMiddleware.js';

const router = Router();

router.use(verifyJWT); 

router.get('/list', verifyRole('superAdmin'), listBusinesses);
router.post('/select', verifyRole('superAdmin'), selectBusiness);
router.delete('/:businessId', verifyRole('superAdmin'), deleteBusiness);


router.get('/', verifyRole('admin', 'superAdmin'), getBusiness);

router.post(
  '/',
  verifyRole('admin', 'superAdmin'),
  upload.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'signature', maxCount: 1 }
  ]),
  createOrUpdateBusiness
);
export default router;