import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  notificationKey: { type: String, required: true },
  type: { type: String, enum: ['expiry', 'receivable', 'supplier_payment'], required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  link: { type: String, default: '/' },
  isRead: { type: Boolean, default: false },
}, { timestamps: true });

notificationSchema.index({ userId: 1, notificationKey: 1 }, { unique: true });
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export default mongoose.model('Notification', notificationSchema);
