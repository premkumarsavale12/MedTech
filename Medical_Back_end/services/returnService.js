import mongoose from 'mongoose';
import Sequence from '../models/Sequence.js';
import SalesReturn from '../models/SalesReturn.js';
import Sale from '../models/Sale.js';
import Product from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';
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

/**
 * Atomic Sales Return:
 * Increases product stock -> logs RETURN StockMovement -> reduces customer outstanding balance -> creates customer ledger transaction
 */
export const processSalesReturn = async ({ businessId, userId, returnData, prefix = 'SRET-' }) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { saleId, invoiceNumber, customerId, customerName, items, refundAmount = 0, refundMode = 'credit_adjust', reason = '' } = returnData;

    const returnNumber = await getNextSequence(businessId, 'sales_return', prefix, session);
    let grandTotal = 0;
    const returnItems = [];

    for (const item of items) {
      const product = await Product.findOne({ _id: item.productId, businessId }).session(session);
      if (!product) throw new ApiError(404, `Product not found: ${item.productId}`);

      const itemTotal = item.quantity * item.rate;
      grandTotal += itemTotal;

      returnItems.push({
        productId: product._id,
        name: product.name,
        sku: product.sku,
        quantity: item.quantity,
        rate: item.rate,
        gstRate: item.gstRate || 0,
        totalTax: 0,
        total: parseFloat(itemTotal.toFixed(2))
      });

      // Stock Increase on Return
      const prevStock = product.currentStock || 0;
      const newStock = prevStock + item.quantity;
      product.currentStock = newStock;
      await product.save({ session });

      // Log Stock Movement
      await StockMovement.create([{
        businessId,
        productId: product._id,
        type: 'RETURN',
        quantity: item.quantity,
        previousStock: prevStock,
        newStock: newStock,
        reference: returnNumber,
        notes: `Sales Return ${returnNumber} for Invoice ${invoiceNumber || 'Direct'}`,
        performedBy: userId
      }], { session });
    }

    const [salesReturn] = await SalesReturn.create([{
      businessId,
      returnNumber,
      saleId: saleId || null,
      invoiceNumber: invoiceNumber || '',
      customerId: customerId || null,
      customerName: customerName || 'Walk-in Customer',
      items: returnItems,
      grandTotal: parseFloat(grandTotal.toFixed(2)),
      refundAmount: parseFloat(refundAmount.toFixed(2)),
      refundMode,
      reason,
      createdBy: userId
    }], { session });

    // Customer Balance Adjustment
    if (customerId) {
      const customer = await Customer.findById(customerId).session(session);
      if (customer) {
        const prevBal = customer.outstandingBalance || 0;
        const newBal = Math.max(0, prevBal - grandTotal);
        customer.outstandingBalance = newBal;
        await customer.save({ session });

        await LedgerTransaction.create([{
          businessId,
          partyType: 'Customer',
          partyId: customer._id,
          customerId: customer._id,
          type: 'RETURN',
          debit: 0,
          credit: grandTotal, // Credit decreases receivable from customer
          balance: newBal,
          referenceId: salesReturn._id,
          referenceType: 'SalesReturn',
          referenceNumber: returnNumber,
          notes: `Sales Return ${returnNumber}: ${reason}`,
          createdBy: userId
        }], { session });
      }
    }

    await session.commitTransaction();
    session.endSession();
    return salesReturn;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};
