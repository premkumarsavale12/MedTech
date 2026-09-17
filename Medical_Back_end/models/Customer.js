import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  name: { type: String, required: true, trim: true },
  mobile: { type: String, trim: true },
  email: { type: String, trim: true, lowercase: true },
  address: { type: String },
  city: { type: String },
  state: { type: String },
  pincode: { type: String },
  gstin: { type: String, trim: true },
  pan: { type: String, trim: true },
  creditLimit: { type: Number, default: 0 },
  outstandingBalance: { type: Number, default: 0 }, // Positive = Customer owes us money
  customerType: {
    type: String,
    enum: ['retail', 'wholesale', 'distributor'],
    default: 'retail'
  },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' }
}, { timestamps: true });

export default mongoose.model('Customer', customerSchema);
