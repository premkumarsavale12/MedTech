import mongoose from 'mongoose';
import { createTenantModelProxy, registerTenantModel } from '../config/tenantModels.js';

const customerSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  name: { type: String, required: true, trim: true },
  customerCode: { type: String, trim: true },
  mobile: { type: String, trim: true, default: '' },
  email: { type: String, trim: true, lowercase: true, default: '' },
  address: { type: String, trim: true, default: '' },
  city: { type: String, trim: true, default: '' },
  state: { type: String, trim: true, default: '' },
  pincode: { type: String, trim: true, default: '' },
  gstin: { type: String, trim: true, default: '' },
  doctorName: { type: String, trim: true, default: '' },
  notes: { type: String, trim: true, default: '' },
  outstandingBalance: { type: Number, default: 0 },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' }
}, { timestamps: true });

customerSchema.index({ businessId: 1, name: 1 });
customerSchema.index({ businessId: 1, mobile: 1 });
customerSchema.index({ businessId: 1, customerCode: 1 }, { unique: true, sparse: true });

const Customer = mongoose.model('Customer', customerSchema);
registerTenantModel('Customer', Customer.schema);
export default createTenantModelProxy('Customer', Customer);
