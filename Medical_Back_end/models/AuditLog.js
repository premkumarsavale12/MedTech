import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  userName: { type: String },
  action: { type: String, required: true }, // e.g., 'CREATE_SALE', 'PURCHASE', 'STOCK_ADJUSTMENT'
  module: { type: String, required: true }, // e.g., 'Sales', 'Inventory', 'Auth'
  details: { type: String },
  ipAddress: { type: String }
}, { timestamps: true });

auditLogSchema.index({ businessId: 1, createdAt: -1 });

export default mongoose.model('AuditLog', auditLogSchema);
