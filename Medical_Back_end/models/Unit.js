import mongoose from 'mongoose';
import { createTenantModelProxy, registerTenantModel } from '../config/tenantModels.js';

const unitSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true }, 
  shortName: { type: String, required: true, trim: true },
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true }
}, { timestamps: true });

const Unit = mongoose.model('Unit', unitSchema);
registerTenantModel('Unit', Unit.schema);
export default createTenantModelProxy('Unit', Unit);