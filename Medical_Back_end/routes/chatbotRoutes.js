import { Router } from 'express';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { askChatbotQuestion, getChatbotStatus } from '../controllers/chatbotController.js';

const router = Router();

router.use(verifyJWT);
router.get('/status', getChatbotStatus);
router.post('/ask', askChatbotQuestion);

export default router;
