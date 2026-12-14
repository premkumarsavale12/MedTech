import mongoose from 'mongoose';
import { createTenantModelProxy, registerTenantModel } from '../config/tenantModels.js';

const stockAllocationSchema = new mongoose.Schema({
  godownId: { type: mongoose.Schema.Types.ObjectId, ref: 'Godown', default: null },
  quantity: { type: Number, required: true, min: 0 }
}, { _id: false });

const saleItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  sku: { type: String },
  hsnCode: { type: String },
  quantity: { type: Number, required: true },
  unit: { type: String, default: 'pcs' },
  mrp: { type: Number, default: 0 },
  rate: { type: Number, required: true }, // Selling price at time of sale
  discount: { type: Number, default: 0 }, // Item-level discount %
  discountAmount: { type: Number, default: 0 },
  taxableAmount: { type: Number, default: 0 },
  gstRate: { type: Number, default: 0 },
  cgst: { type: Number, default: 0 },
  sgst: { type: Number, default: 0 },
  igst: { type: Number, default: 0 },
  cess: { type: Number, default: 0 },
  totalTax: { type: Number, default: 0 },
  total: { type: Number, required: true },
  stockAllocations: { type: [stockAllocationSchema], default: [] }
}, { _id: false });

const paymentDetailSchema = new mongoose.Schema({
  mode: {
    type: String,
    enum: ['cash', 'upi', 'card', 'bank', 'credit'],
    required: true
  },
  amount: { type: Number, required: true },
  reference: { type: String } // UPI ref, card last 4, bank ref etc.
}, { _id: false });

const saleSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  invoiceNumber: { type: String, required: true },
  invoiceDate: { type: Date, default: Date.now },
  invoiceType: { type: String, enum: ['B2B', 'B2C'], default: 'B2C' },

  irn: { type: String },
  ackNo: { type: String },
  ackDate: { type: Date },
  signedQRCode: { type: String },
  ewayBillNo: { type: String },
  ewayBillDate: { type: Date },
  vehicleNumber: { type: String },

  customerId: { type: mongoose.Schema.Types.ObjectId },
  customerName: { type: String, default: 'Walk-in Customer' },
  customerMobile: { type: String },
  doctorName: { type: String },
  customerGstin: { type: String },
  customerAddress: { type: String },

  items: [saleItemSchema],

  // Totals
  subTotal: { type: Number, default: 0 },         // Sum of (qty * rate)
  totalDiscount: { type: Number, default: 0 },     // Item discounts + invoice discount
  invoiceDiscount: { type: Number, default: 0 },   // Invoice-level flat discount
  invoiceDiscountPercent: { type: Number, default: 0 },
  taxableAmount: { type: Number, default: 0 },

  totalCgst: { type: Number, default: 0 },
  totalSgst: { type: Number, default: 0 },
  totalIgst: { type: Number, default: 0 },
  totalCess: { type: Number, default: 0 },
  totalTax: { type: Number, default: 0 },

  roundOff: { type: Number, default: 0 },
  grandTotal: { type: Number, required: true },

  // Payment
  amountPaid: { type: Number, default: 0 },
  amountDue: { type: Number, default: 0 },
  paymentStatus: {
    type: String,
    enum: ['paid', 'partial', 'credit', 'cancelled', 'returned'],
    default: 'paid'
  },
  payments: [paymentDetailSchema],

  // Additional
  notes: { type: String },
  status: { type: String, enum: ['active', 'cancelled', 'on_hold', 'returned'], default: 'active' },
  cancelledAt: { type: Date },
  cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  cancelReason: { type: String },
  returnedAt: { type: Date },
  returnedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  returnReason: { type: String },
  returnedAmount: { type: Number, default: 0 },

  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

// Unique invoice number per business
saleSchema.index({ businessId: 1, invoiceNumber: 1 }, { unique: true });

const Sale = mongoose.model('Sale', saleSchema);
registerTenantModel('Sale', Sale.schema);
export default createTenantModelProxy('Sale', Sale);