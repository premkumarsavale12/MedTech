import { Router } from 'express';
import { createDocument, getDocuments, updateDocumentStatus } from '../controllers/documentController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(verifyJWT);

router.post('/', createDocument);
router.get('/', getDocuments);
router.put('/:id/status', updateDocumentStatus);

export default router;
