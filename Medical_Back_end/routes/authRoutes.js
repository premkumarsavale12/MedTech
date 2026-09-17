import { Router } from 'express';
import { 
  register, 
  login, 
  logout, 
  getProfile, 
  changePassword, 
  forgotPassword, 
  resetPassword 
} from '../controllers/authController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.post('/forgot-password', forgotPassword);
router.put('/reset-password/:resettoken', resetPassword);

// Protected routes
router.use(verifyJWT);
router.get('/profile', getProfile);
router.post('/change-password', changePassword);

export default router;
