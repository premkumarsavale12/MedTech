import mongoose from 'mongoose';
import { createTenantModelProxy, registerTenantModel } from '../config/tenantModels.js';

const ledgerTransactionSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  
  partyType: {
    type: String,
    enum: ['Customer', 'Supplier'],
    default: 'Customer'
  },
  partyId: {
    type: mongoose.Schema.Types.ObjectId,
    refPath: 'partyType'
  },
  customerId: { type: mongoose.Schema.Types.ObjectId },
  supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' },
  
  type: {
    type: String,
    enum: ['INVOICE', 'PURCHASE', 'PAYMENT', 'RECEIPT', 'RETURN', 'ADJUSTMENT'],
    required: true
  },

  debit: { type: Number, default: 0 },
  credit: { type: Number, default: 0 },
  balance: { type: Number, required: true },

  referenceId: { type: mongoose.Schema.Types.ObjectId },
  referenceType: { type: String }, // 'Sale', 'Purchase', 'Payment', etc.
  referenceNumber: { type: String },

  notes: { type: String },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

ledgerTransactionSchema.index({ businessId: 1, customerId: 1, createdAt: -1 });
ledgerTransactionSchema.index({ businessId: 1, supplierId: 1, createdAt: -1 });
ledgerTransactionSchema.index({ businessId: 1, partyId: 1, createdAt: -1 });

const LedgerTransaction = mongoose.model('LedgerTransaction', ledgerTransactionSchema);
registerTenantModel('LedgerTransaction', LedgerTransaction.schema);
export default createTenantModelProxy('LedgerTransaction', LedgerTransaction);