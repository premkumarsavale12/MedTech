import mongoose from 'mongoose';

const expenseCategorySchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  name: { type: String, required: true, trim: true },
  description: { type: String }
}, { timestamps: true });

expenseCategorySchema.index({ businessId: 1, name: 1 }, { unique: true });

export default mongoose.model('ExpenseCategory', expenseCategorySchema);
