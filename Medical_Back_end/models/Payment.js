import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  paymentNumber: { type: String, required: true },
  type: {
    type: String,
    enum: ['RECEIPT', 'PAYMENT'], // RECEIPT = from customer, PAYMENT = to supplier
    required: true
  },
  partyType: {
    type: String,
    enum: ['Customer', 'Supplier'],
    required: true
  },
  partyId: {
    type: mongoose.Schema.Types.ObjectId,
    refPath: 'partyType',
    required: true
  },
  partyName: { type: String, required: true },
  amount: { type: Number, required: true },
  paymentMode: {
    type: String,
    enum: ['cash', 'upi', 'card', 'bank'],
    default: 'cash'
  },
  referenceNumber: { type: String }, // Transaction ID, Cheque number, etc.
  notes: { type: String },
  date: { type: Date, default: Date.now },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

paymentSchema.index({ businessId: 1, paymentNumber: 1 }, { unique: true });
paymentSchema.index({ businessId: 1, partyId: 1 });

export default mongoose.model('Payment', paymentSchema);
