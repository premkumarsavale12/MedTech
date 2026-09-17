import { Router } from 'express';
import { createOrUpdateBusiness, getBusiness } from '../controllers/businessController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { upload } from '../middlewares/uploadMiddleware.js';

const router = Router();

router.use(verifyJWT); // All business routes are protected

// GET /api/business
router.get('/', getBusiness);

// POST /api/business
router.post(
  '/', 
  upload.fields([
    { name: 'logo', maxCount: 1 }, 
    { name: 'signature', maxCount: 1 }
  ]), 
  createOrUpdateBusiness
);

export default router;
