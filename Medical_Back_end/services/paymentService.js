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

export const updatePaymentRecord = async ({ paymentId, businessId, userId, updatePayload }) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const payment = await Payment.findOne({ _id: paymentId, businessId }).session(session);
    if (!payment) throw new ApiError(404, 'Payment record not found');

    const oldAmount = Number(payment.amount) || 0;
    const { partyName, amount, paymentMode, referenceNumber, notes, date } = updatePayload;

    const newAmount = amount !== undefined && amount !== '' ? Number(amount) : oldAmount;
    if (!Number.isFinite(newAmount) || newAmount <= 0) {
      throw new ApiError(400, 'Payment amount must be greater than zero');
    }

    if (partyName !== undefined && !payment.partyId) payment.partyName = partyName;
    payment.amount = newAmount;
    if (paymentMode) payment.paymentMode = paymentMode;
    if (referenceNumber !== undefined) payment.referenceNumber = referenceNumber;
    if (notes !== undefined) payment.notes = notes;
    if (date) payment.date = new Date(date);

    await payment.save({ session });

    const delta = parseFloat((newAmount - oldAmount).toFixed(2));
    if (delta !== 0 && payment.partyId) {
      if (payment.type === 'RECEIPT') {
        const customer = await Customer.findOne({ _id: payment.partyId, businessId }).session(session);
        if (customer) {
          const nextBalance = Math.max(0, parseFloat(((customer.outstandingBalance || 0) - delta).toFixed(2)));
          customer.outstandingBalance = nextBalance;
          await customer.save({ session });

          await LedgerTransaction.create([{
            businessId,
            partyType: 'Customer',
            partyId: customer._id,
            customerId: customer._id,
            type: 'ADJUSTMENT',
            debit: delta < 0 ? Math.abs(delta) : 0,
            credit: delta > 0 ? delta : 0,
            balance: nextBalance,
            referenceId: payment._id,
            referenceNumber: payment.paymentNumber,
            referenceType: 'PaymentEdit',
            notes: `Updated Receipt ${payment.paymentNumber}`,
            createdBy: userId
          }], { session });
        }
      } else if (payment.type === 'PAYMENT') {
        const supplier = await Supplier.findOne({ _id: payment.partyId, businessId }).session(session);
        if (supplier) {
          const nextBalance = Math.max(0, parseFloat(((supplier.outstandingBalance || 0) - delta).toFixed(2)));
          supplier.outstandingBalance = nextBalance;
          await supplier.save({ session });

          await LedgerTransaction.create([{
            businessId,
            partyType: 'Supplier',
            partyId: supplier._id,
            supplierId: supplier._id,
            type: 'ADJUSTMENT',
            debit: delta > 0 ? delta : 0,
            credit: delta < 0 ? Math.abs(delta) : 0,
            balance: nextBalance,
            referenceId: payment._id,
            referenceNumber: payment.paymentNumber,
            referenceType: 'PaymentEdit',
            notes: `Updated Payment ${payment.paymentNumber}`,
            createdBy: userId
          }], { session });
        }
      }
    }

    await session.commitTransaction();
    session.endSession();
    return payment;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};

export const deletePaymentRecord = async ({ paymentId, businessId, userId }) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const payment = await Payment.findOne({ _id: paymentId, businessId }).session(session);
    if (!payment) throw new ApiError(404, 'Payment record not found');

    const reverseAmount = Number(payment.amount) || 0;

    if (reverseAmount > 0 && payment.partyId) {
      if (payment.type === 'RECEIPT') {
        const customer = await Customer.findOne({ _id: payment.partyId, businessId }).session(session);
        if (customer) {
          const nextBalance = parseFloat(((customer.outstandingBalance || 0) + reverseAmount).toFixed(2));
          customer.outstandingBalance = nextBalance;
          await customer.save({ session });

          await LedgerTransaction.create([{
            businessId,
            partyType: 'Customer',
            partyId: customer._id,
            customerId: customer._id,
            type: 'ADJUSTMENT',
            debit: reverseAmount,
            credit: 0,
            balance: nextBalance,
            referenceId: payment._id,
            referenceNumber: payment.paymentNumber,
            referenceType: 'PaymentDelete',
            notes: `Reversed deleted Receipt ${payment.paymentNumber}`,
            createdBy: userId
          }], { session });
        }
      } else if (payment.type === 'PAYMENT') {
        const supplier = await Supplier.findOne({ _id: payment.partyId, businessId }).session(session);
        if (supplier) {
          const nextBalance = parseFloat(((supplier.outstandingBalance || 0) + reverseAmount).toFixed(2));
          supplier.outstandingBalance = nextBalance;
          await supplier.save({ session });

          await LedgerTransaction.create([{
            businessId,
            partyType: 'Supplier',
            partyId: supplier._id,
            supplierId: supplier._id,
            type: 'ADJUSTMENT',
            debit: 0,
            credit: reverseAmount,
            balance: nextBalance,
            referenceId: payment._id,
            referenceNumber: payment.paymentNumber,
            referenceType: 'PaymentDelete',
            notes: `Reversed deleted Payment ${payment.paymentNumber}`,
            createdBy: userId
          }], { session });
        }
      }
    }

    await Payment.deleteOne({ _id: payment._id, businessId }).session(session);

    await session.commitTransaction();
    session.endSession();
    return payment;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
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