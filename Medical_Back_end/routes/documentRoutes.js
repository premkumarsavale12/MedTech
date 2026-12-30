import { Router } from 'express';
import {
  createDocument,
  getDocuments,
  getDocumentById,
  updateDocument,
  updateDocumentStatus,
  deleteDocument
} from '../controllers/documentController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant } from '../middlewares/tenantMiddleware.js';

const router = Router();
router.use(verifyJWT);
router.use(requireTenant);

router.post('/', createDocument);
router.get('/', getDocuments);
router.get('/:id', getDocumentById);
router.put('/:id', updateDocument);
router.put('/:id/status', updateDocumentStatus);
router.delete('/:id', deleteDocument);

export default router;
