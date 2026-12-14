import mongoose from 'mongoose';
import { createTenantModelProxy, registerTenantModel } from '../config/tenantModels.js';

const expenseSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  expenseNumber: { type: String, required: true },
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'ExpenseCategory', required: true },
  categoryName: { type: String, required: true },
  amount: { type: Number, required: true },
  paymentMode: {
    type: String,
    enum: ['cash', 'bank', 'upi', 'card'],
    default: 'cash'
  },
  referenceNumber: { type: String },
  notes: { type: String },
  date: { type: Date, default: Date.now },
  receiptImage: { type: String },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

expenseSchema.index({ businessId: 1, date: -1 });

const Expense = mongoose.model('Expense', expenseSchema);
registerTenantModel('Expense', Expense.schema);
export default createTenantModelProxy('Expense', Expense);