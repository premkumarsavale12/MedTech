import { Router } from 'express';
import { getStaffMembers, createStaffMember, updateStaffStatus, getAuditLogs } from '../controllers/staffController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(verifyJWT);

router.get('/audit-logs', getAuditLogs);
router.get('/', getStaffMembers);
router.post('/', createStaffMember);
router.put('/:id', updateStaffStatus);

export default router;
