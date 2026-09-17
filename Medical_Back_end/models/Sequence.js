import mongoose from 'mongoose';

// Atomic counter per business for sequential invoice numbers
const sequenceSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true },
  sequenceName: { type: String, required: true }, // e.g. 'invoice'
  currentValue: { type: Number, default: 0 }
});

sequenceSchema.index({ businessId: 1, sequenceName: 1 }, { unique: true });

export default mongoose.model('Sequence', sequenceSchema);
