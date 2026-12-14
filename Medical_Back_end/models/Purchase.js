import mongoose from 'mongoose';
import { createTenantModelProxy, registerTenantModel } from '../config/tenantModels.js';

const stockAllocationSchema = new mongoose.Schema({
  godownId: { type: mongoose.Schema.Types.ObjectId, ref: 'Godown', default: null },
  quantity: { type: Number, required: true, min: 0 }
}, { _id: false });

const purchaseItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  sku: { type: String },
  batchNumber: { type: String },
  manufacturingDate: { type: Date },
  expiryDate: { type: Date },
  quantity: { type: Number, required: true },
  unit: { type: String, default: 'pcs' },
  purchasePrice: { type: Number, required: true },
  sellingPrice: { type: Number },
  mrp: { type: Number },
  discount: { type: Number, default: 0 },
  discountAmount: { type: Number, default: 0 },
  taxableAmount: { type: Number, default: 0 },
  gstRate: { type: Number, default: 0 },
  cgst: { type: Number, default: 0 },
  sgst: { type: Number, default: 0 },
  igst: { type: Number, default: 0 },
  totalTax: { type: Number, default: 0 },
  total: { type: Number, required: true },
  stockAllocations: { type: [stockAllocationSchema], default: [] }
}, { _id: false });

const purchaseSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  purchaseNumber: { type: String, required: true },
  supplierInvoiceNumber: { type: String, trim: true },
  purchaseDate: { type: Date, default: Date.now },

  supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
  supplierName: { type: String, required: true },
  supplierGstin: { type: String },

  items: [purchaseItemSchema],

  subTotal: { type: Number, default: 0 },
  totalDiscount: { type: Number, default: 0 },
  taxableAmount: { type: Number, default: 0 },
  totalCgst: { type: Number, default: 0 },
  totalSgst: { type: Number, default: 0 },
  totalIgst: { type: Number, default: 0 },
  totalTax: { type: Number, default: 0 },
  roundOff: { type: Number, default: 0 },
  grandTotal: { type: Number, required: true },

  qrCodeUrl: { type: String },
  signedQRCode: { type: String },

  amountPaid: { type: Number, default: 0 },
  amountDue: { type: Number, default: 0 },
  paymentStatus: {
    type: String,
    enum: ['paid', 'partial', 'credit', 'cancelled'],
    default: 'credit'
  },
  payments: [{
    mode: { type: String, enum: ['cash', 'upi', 'card', 'bank', 'credit'] },
    amount: { type: Number },
    reference: { type: String }
  }],

  notes: { type: String },
  status: { type: String, enum: ['active', 'cancelled'], default: 'active' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

purchaseSchema.index({ businessId: 1, purchaseNumber: 1 }, { unique: true });

const Purchase = mongoose.model('Purchase', purchaseSchema);
registerTenantModel('Purchase', Purchase.schema);
export default createTenantModelProxy('Purchase', Purchase);