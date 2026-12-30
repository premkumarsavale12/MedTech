import { Router } from 'express';
import { getStaffMembers, createStaffMember, updateStaffStatus, getAuditLogs } from '../controllers/staffController.js';
import { verifyJWT } from '../middlewares/authMiddleware.js';
import { requireTenant } from '../middlewares/tenantMiddleware.js';
import { verifyRole } from '../middlewares/roleMiddleware.js';

const router = Router();
router.use(verifyJWT);
router.use(requireTenant);

router.get('/audit-logs', verifyRole('admin', 'superAdmin', 'manager'), getAuditLogs);
router.get('/', verifyRole('admin', 'superAdmin', 'manager'), getStaffMembers);
router.post('/', verifyRole('admin', 'superAdmin'), createStaffMember);
router.put('/:id', verifyRole('admin', 'superAdmin'), updateStaffStatus);

export default router;