import mongoose from 'mongoose';
import { createTenantModelProxy, registerTenantModel } from '../config/tenantModels.js';

const godownSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  name: { type: String, required: true, trim: true },
  location: { type: String },
  managerName: { type: String },
  contactNumber: { type: String },
  isDefault: { type: Boolean, default: false },
  stockVersion: { type: Number, default: 0 }
}, { timestamps: true });

godownSchema.index({ businessId: 1, name: 1 }, { unique: true });

const Godown = mongoose.model('Godown', godownSchema);
registerTenantModel('Godown', Godown.schema);
export default createTenantModelProxy('Godown', Godown);