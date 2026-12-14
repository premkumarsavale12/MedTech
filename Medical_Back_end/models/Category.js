import mongoose from 'mongoose';
import { createTenantModelProxy, registerTenantModel } from '../config/tenantModels.js';

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true }
}, { timestamps: true });

const Category = mongoose.model('Category', categorySchema);
registerTenantModel('Category', Category.schema);
export default createTenantModelProxy('Category', Category);