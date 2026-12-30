import mongoose from 'mongoose';
import Sequence from '../models/Sequence.js';
import Payment from '../models/Payment.js';
import Supplier from '../models/Supplier.js';
import Customer from '../models/Customer.js';
import LedgerTransaction from '../models/LedgerTransaction.js';
import { ApiError } from '../utils/apiError.js';

const getNextSequence = async (businessId, sequenceName, prefix, session) => {
  const seq = await Sequence.findOneAndUpdate(
    { businessId, sequenceName },
    { $inc: { currentValue: 1 } },
    { new: true, upsert: true, session }
  );
  return `${prefix}${seq.currentValue}`;
};

export const processPayment = async ({ businessId, userId, paymentData }) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { type, partyType, partyId, partyName: incomingPartyName, amount, paymentMode = 'cash', referenceNumber = '', notes = '', date } = paymentData;
    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) throw new ApiError(400, 'Payment amount must be greater than zero');

    const prefix = type === 'RECEIPT' ? 'REC-' : 'PAY-';
    const seqName = type === 'RECEIPT' ? 'receipt_num' : 'payment_num';
    const paymentNumber = await getNextSequence(businessId, seqName, prefix, session);

    let partyName = incomingPartyName?.trim() || '';
    let newBalance = 0;

    if (type === 'RECEIPT') {
      let customer = null;
      if (partyId) {
        customer = await Customer.findOne({ _id: partyId, businessId }).session(session);
        if (!customer) throw new ApiError(404, 'Customer not found');
        partyName = customer.name;
        const prevBal = customer.outstandingBalance || 0;
        newBalance = Math.max(0, parseFloat((prevBal - numAmount).toFixed(2)));
        customer.outstandingBalance = newBalance;
        await customer.save({ session });
      } else {
        partyName = partyName || 'Walk-in Customer';
        newBalance = 0;
      }

      await LedgerTransaction.create([{
        businessId,
        partyType: 'Customer',
        partyId: customer ? customer._id : null,
        customerId: customer ? customer._id : null,
        type: 'RECEIPT',
        debit: 0,
        credit: numAmount,
        balance: newBalance,
        referenceNumber: paymentNumber,
        referenceType: 'Payment',
        notes: `Receipt ${paymentNumber} via ${paymentMode.toUpperCase()}${referenceNumber ? ` (${referenceNumber})` : ''}`,
        createdBy: userId
      }], { session });

    } else if (type === 'PAYMENT') {
      // Payment Made to Supplier
      const supplier = await Supplier.findOne({ _id: partyId, businessId }).session(session);
      if (!supplier) throw new ApiError(404, 'Supplier not found');
      partyName = supplier.name;

      const prevBal = supplier.outstandingBalance || 0;
      newBalance = Math.max(0, prevBal - numAmount);
      supplier.outstandingBalance = newBalance;
      await supplier.save({ session });

      await LedgerTransaction.create([{
        businessId,
        partyType: 'Supplier',
        partyId: supplier._id,
        supplierId: supplier._id,
        type: 'PAYMENT',
        debit: numAmount,
        credit: 0,
        balance: newBalance,
        referenceNumber: paymentNumber,
        referenceType: 'Payment',
        notes: `Payment ${paymentNumber} via ${paymentMode.toUpperCase()}${referenceNumber ? ` (${referenceNumber})` : ''}`,
        createdBy: userId
      }], { session });
    } else {
      throw new ApiError(400, 'Invalid payment type');
    }

    const [payment] = await Payment.create([{
      businessId,
      paymentNumber,
      type,
      partyType,
      partyId,
      partyName,
      amount: numAmount,
      paymentMode,
      referenceNumber,
      notes,
      date: date || new Date(),
      createdBy: userId
    }], { session });

    await session.commitTransaction();
    session.endSession();
    return payment;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};