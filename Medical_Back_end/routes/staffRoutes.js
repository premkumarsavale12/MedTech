import { Router } from 'express';
import { getStaffMembers, createStaffMember, updateStaffStatus, getAuditLogs } from '../controllers/staffController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant } from '../middlewares/tenantMiddleware.js';

const router = Router();
router.use(verifyJWT);
router.use(requireTenant);

router.get('/audit-logs', getAuditLogs);
router.get('/', getStaffMembers);
router.post('/', createStaffMember);
router.put('/:id', updateStaffStatus);

export default router;