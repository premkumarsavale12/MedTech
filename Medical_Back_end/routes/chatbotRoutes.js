import { Router } from 'express';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant } from '../middlewares/tenantMiddleware.js';
import { askChatbotQuestion, getChatbotStatus } from '../controllers/chatbotController.js';

const router = Router();

router.use(verifyJWT);
router.use(requireTenant);
router.get('/status', getChatbotStatus);
router.post('/ask', askChatbotQuestion);

export default router;
