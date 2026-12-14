import mongoose from 'mongoose';
import { createTenantModelProxy, registerTenantModel } from '../config/tenantModels.js';

const supplierSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  name: { type: String, required: true, trim: true },
  supplierCode: { type: String, trim: true, unique: true, sparse: true },
  companyName: { type: String, trim: true },
  mobile: { type: String, trim: true },
  email: { type: String, trim: true, lowercase: true },
  address: { type: String },
  city: { type: String },
  state: { type: String },
  pincode: { type: String },
  gstin: { type: String, trim: true },
  pan: { type: String, trim: true },
  outstandingBalance: { type: Number, default: 0 }, // Positive = We owe the supplier (Payable)
  status: { type: String, enum: ['active', 'inactive'], default: 'active' }
}, { timestamps: true });

supplierSchema.index({ businessId: 1, name: 1 });

const Supplier = mongoose.model('Supplier', supplierSchema);
registerTenantModel('Supplier', Supplier.schema);
export default createTenantModelProxy('Supplier', Supplier);