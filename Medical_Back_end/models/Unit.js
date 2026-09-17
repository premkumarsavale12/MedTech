import mongoose from 'mongoose';

const unitSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true }, // e.g. "Pieces", "Kg", "Box"
  shortName: { type: String, required: true, trim: true }, // e.g. "pcs", "kg"
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true }
}, { timestamps: true });

export default mongoose.model('Unit', unitSchema);
