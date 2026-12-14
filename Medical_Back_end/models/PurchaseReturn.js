import mongoose from 'mongoose';
import { createTenantModelProxy, registerTenantModel } from '../config/tenantModels.js';

const stockAllocationSchema = new mongoose.Schema({
  godownId: { type: mongoose.Schema.Types.ObjectId, ref: 'Godown', default: null },
  quantity: { type: Number, required: true, min: 0 }
}, { _id: false });

const purchaseReturnItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  sku: { type: String },
  quantity: { type: Number, required: true },
  purchasePrice: { type: Number, required: true },
  gstRate: { type: Number, default: 0 },
  totalTax: { type: Number, default: 0 },
  total: { type: Number, required: true },
  stockAllocations: { type: [stockAllocationSchema], default: [] }
}, { _id: false });

const purchaseReturnSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  returnNumber: { type: String, required: true },
  purchaseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Purchase' },
  purchaseNumber: { type: String },
  returnDate: { type: Date, default: Date.now },

  supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
  supplierName: { type: String, required: true },

  items: [purchaseReturnItemSchema],
  grandTotal: { type: Number, required: true },
  reason: { type: String },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

purchaseReturnSchema.index({ businessId: 1, returnNumber: 1 }, { unique: true });

const PurchaseReturn = mongoose.model('PurchaseReturn', purchaseReturnSchema);
registerTenantModel('PurchaseReturn', PurchaseReturn.schema);
export default createTenantModelProxy('PurchaseReturn', PurchaseReturn);