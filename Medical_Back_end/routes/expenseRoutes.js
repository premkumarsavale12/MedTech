import { Router } from 'express';
import {
  createExpense,
  getExpenses,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  updateExpense,
  deleteExpense
} from '../controllers/expenseController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant } from '../middlewares/tenantMiddleware.js';
import { verifyRole } from '../middlewares/roleMiddleware.js';

const router = Router();
router.use(verifyJWT);
router.use(requireTenant);

router.get('/categories', getCategories);
router.post('/categories', verifyRole('admin', 'superAdmin', 'manager', 'accountant'), createCategory);
router.put('/categories/:id', verifyRole('admin', 'superAdmin', 'manager', 'accountant'), updateCategory);
router.delete('/categories/:id', verifyRole('admin', 'superAdmin', 'manager', 'accountant'), deleteCategory);
router.post('/', verifyRole('admin', 'superAdmin', 'manager', 'accountant'), createExpense);
router.get('/', getExpenses);
router.put('/:id', verifyRole('admin', 'superAdmin', 'manager', 'accountant'), updateExpense);
router.delete('/:id', verifyRole('admin', 'superAdmin', 'manager', 'accountant'), deleteExpense);

export default router;