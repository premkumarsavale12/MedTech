import AuditLog from '../models/AuditLog.js';

export const logAudit = async ({
  businessId,
  userId,
  userName,
  action,
  module,
  details = '',
  ipAddress = ''
}) => {
  try {
    if (!businessId || !action || !module) return;
    await AuditLog.create({
      businessId,
      userId: userId || undefined,
      userName: userName || '',
      action,
      module,
      details,
      ipAddress
    });
  } catch {
    // Audit logging must never interrupt the primary business operation
  }
};
