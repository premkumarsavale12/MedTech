import { Router } from 'express';
import {
  createSupplier, getSuppliers, getSupplierById,
  updateSupplier, deleteSupplier, getSupplierLedger
} from '../controllers/supplierController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant } from '../middlewares/tenantMiddleware.js';

const router = Router();
router.use(verifyJWT);
router.use(requireTenant);

router.post('/', createSupplier);
router.get('/', getSuppliers);
router.get('/:id', getSupplierById);
router.put('/:id', updateSupplier);
router.delete('/:id', deleteSupplier);
router.get('/:id/ledger', getSupplierLedger);

export default router;