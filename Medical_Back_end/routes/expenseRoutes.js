import { Router } from 'express';
import { createExpense, getExpenses, getCategories, createCategory } from '../controllers/expenseController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(verifyJWT);

router.get('/categories', getCategories);
router.post('/categories', createCategory);
router.post('/', createExpense);
router.get('/', getExpenses);

export default router;
