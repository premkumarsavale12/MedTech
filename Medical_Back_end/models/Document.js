import mongoose from 'mongoose';
import { createTenantModelProxy, registerTenantModel } from '../config/tenantModels.js';

const documentItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  name: { type: String, required: true },
  sku: { type: String },
  quantity: { type: Number, required: true },
  rate: { type: Number, required: true },
  discount: { type: Number, default: 0 },
  gstRate: { type: Number, default: 0 },
  totalTax: { type: Number, default: 0 },
  total: { type: Number, required: true }
}, { _id: false });

const documentSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  documentNumber: { type: String, required: true },
  type: {
    type: String,
    enum: ['QUOTATION', 'PURCHASE_ORDER', 'DELIVERY_CHALLAN'],
    required: true
  },
  date: { type: Date, default: Date.now },
  validUntil: { type: Date },

  // Party info (Customer for Quotation/Challan, Supplier for PO)
  partyType: { type: String, enum: ['Customer', 'Supplier'] },
  partyId: { type: mongoose.Schema.Types.ObjectId },
  partyName: { type: String, required: true },

  items: [documentItemSchema],

  subTotal: { type: Number, default: 0 },
  totalDiscount: { type: Number, default: 0 },
  totalTax: { type: Number, default: 0 },
  grandTotal: { type: Number, required: true },

  status: {
    type: String,
    enum: ['draft', 'sent', 'accepted', 'converted', 'cancelled'],
    default: 'draft'
  },
  convertedToInvoice: { type: String }, // Invoice number if converted
  notes: { type: String },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

documentSchema.index({ businessId: 1, type: 1, documentNumber: 1 }, { unique: true });

const Document = mongoose.model('Document', documentSchema);
registerTenantModel('Document', Document.schema);
export default createTenantModelProxy('Document', Document);