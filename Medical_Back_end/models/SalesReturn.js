import mongoose from 'mongoose';
import { createTenantModelProxy, registerTenantModel } from '../config/tenantModels.js';

const stockAllocationSchema = new mongoose.Schema({
  godownId: { type: mongoose.Schema.Types.ObjectId, ref: 'Godown', default: null },
  quantity: { type: Number, required: true, min: 0 }
}, { _id: false });

const salesReturnItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  sku: { type: String },
  quantity: { type: Number, required: true },
  rate: { type: Number, required: true },
  gstRate: { type: Number, default: 0 },
  totalTax: { type: Number, default: 0 },
  total: { type: Number, required: true },
  stockAllocations: { type: [stockAllocationSchema], default: [] }
}, { _id: false });

const salesReturnSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  returnNumber: { type: String, required: true },
  saleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sale' },
  invoiceNumber: { type: String },
  returnDate: { type: Date, default: Date.now },

  customerId: { type: mongoose.Schema.Types.ObjectId },
  customerName: { type: String, default: 'Walk-in Customer' },

  items: [salesReturnItemSchema],
  grandTotal: { type: Number, required: true },
  refundAmount: { type: Number, default: 0 },
  refundMode: { type: String, enum: ['cash', 'upi', 'bank', 'credit_adjust'], default: 'credit_adjust' },
  reason: { type: String },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

salesReturnSchema.index({ businessId: 1, returnNumber: 1 }, { unique: true });

const SalesReturn = mongoose.model('SalesReturn', salesReturnSchema);
registerTenantModel('SalesReturn', SalesReturn.schema);
export default createTenantModelProxy('SalesReturn', SalesReturn);