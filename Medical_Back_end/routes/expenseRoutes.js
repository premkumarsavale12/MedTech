import { Router } from 'express';
import {
  createExpense,
  getExpenses,
  getCategories,
  createCategory,
  updateExpense,
  deleteExpense
} from '../controllers/expenseController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant } from '../middlewares/tenantMiddleware.js';

const router = Router();
router.use(verifyJWT);
router.use(requireTenant);

router.get('/categories', getCategories);
router.post('/categories', createCategory);
router.post('/', createExpense);
router.get('/', getExpenses);
router.put('/:id', updateExpense);
router.delete('/:id', deleteExpense);

export default router;