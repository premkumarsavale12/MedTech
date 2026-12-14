import mongoose from 'mongoose';
import { createTenantModelProxy, registerTenantModel } from '../config/tenantModels.js';

const brandSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true }
}, { timestamps: true });

const Brand = mongoose.model('Brand', brandSchema);
registerTenantModel('Brand', Brand.schema);
export default createTenantModelProxy('Brand', Brand);