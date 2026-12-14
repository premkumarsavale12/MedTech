import mongoose from 'mongoose';
import { createTenantModelProxy, registerTenantModel } from '../config/tenantModels.js';

// Atomic counter per business for sequential invoice numbers
const sequenceSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true },
  sequenceName: { type: String, required: true }, // e.g. 'invoice'
  currentValue: { type: Number, default: 0 }
});

sequenceSchema.index({ businessId: 1, sequenceName: 1 }, { unique: true });

const Sequence = mongoose.model('Sequence', sequenceSchema);
registerTenantModel('Sequence', Sequence.schema);
export default createTenantModelProxy('Sequence', Sequence);