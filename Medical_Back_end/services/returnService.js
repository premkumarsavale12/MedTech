import mongoose from 'mongoose';
import Sequence from '../models/Sequence.js';
import SalesReturn from '../models/SalesReturn.js';
import Sale from '../models/Sale.js';
import Product from '../models/Product.js';
import Customer from '../models/Customer.js';
import LedgerTransaction from '../models/LedgerTransaction.js';
import { ApiError } from '../utils/apiError.js';
import { applyStockChangeAcrossGodowns, restoreGodownStock } from './godownStockService.js';

const getNextSequence = async (businessId, sequenceName, prefix, session) => {
  const seq = await Sequence.findOneAndUpdate(
    { businessId, sequenceName },
    { $inc: { currentValue: 1 } },
    { new: true, upsert: true, session }
  );
  return `${prefix}${seq.currentValue}`;
};

export const processSalesReturn = async ({ businessId, userId, returnData, prefix = 'SRET-' }) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { saleId, invoiceNumber, customerId, customerName, items, refundAmount = 0, refundMode = 'credit_adjust', reason = '' } = returnData;
    if (!Array.isArray(items) || items.length === 0) throw new ApiError(400, 'At least one return item is required');

    let sourceSale = null;
    if (saleId || invoiceNumber) {
      const query = { businessId };
      if (saleId) query._id = saleId;
      else query.invoiceNumber = invoiceNumber;
      sourceSale = await Sale.findOne(query).session(session);
      if (!sourceSale) throw new ApiError(404, 'Sale for return was not found');
      if (!['active', 'returned'].includes(sourceSale.status)) {
        throw new ApiError(400, 'This sale cannot be returned in its current state');
      }
    }

    const previousReturns = sourceSale
      ? await SalesReturn.find({ businessId, saleId: sourceSale._id }).session(session)
      : [];
    const soldByProduct = new Map();
    const returnedByProduct = new Map();
    const returnedByLocation = new Map();
    for (const soldItem of sourceSale?.items || []) {
      const key = String(soldItem.productId);
      soldByProduct.set(key, (soldByProduct.get(key) || 0) + Number(soldItem.quantity));
    }
    for (const previousReturn of previousReturns) {
      for (const returnedItem of previousReturn.items) {
        const key = String(returnedItem.productId);
        returnedByProduct.set(key, (returnedByProduct.get(key) || 0) + Number(returnedItem.quantity));
        for (const allocation of returnedItem.stockAllocations || []) {
          const locationKey = `${key}:${allocation.godownId || 'unassigned'}`;
          returnedByLocation.set(locationKey, (returnedByLocation.get(locationKey) || 0) + Number(allocation.quantity));
        }
      }
    }
    const currentReturnByProduct = new Map();
    for (const item of items) {
      const key = String(item.productId);
      const quantity = Number(item.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0) throw new ApiError(400, 'Invalid sales return quantity');
      const totalReturned = (returnedByProduct.get(key) || 0) +
        (currentReturnByProduct.get(key) || 0) + quantity;
      if (sourceSale && totalReturned > (soldByProduct.get(key) || 0)) {
        throw new ApiError(400, 'Return quantity exceeds the remaining sold quantity');
      }
      currentReturnByProduct.set(key, (currentReturnByProduct.get(key) || 0) + quantity);
    }

    const returnNumber = await getNextSequence(businessId, 'sales_return', prefix, session);
    let grandTotal = 0;
    const returnItems = [];

    for (const item of items) {
      const product = await Product.findOne({ _id: item.productId, businessId }).session(session);
      if (!product) throw new ApiError(404, `Product not found: ${item.productId}`);

      const quantity = Number(item.quantity);
      const rate = Number(item.rate);
      if (!Number.isFinite(rate) || rate < 0) throw new ApiError(400, 'Invalid sales return rate');
      const itemTotal = quantity * rate;
      grandTotal += itemTotal;

      const returnItem = {
        productId: product._id,
        name: product.name,
        sku: product.sku,
        quantity,
        rate,
        gstRate: item.gstRate || 0,
        totalTax: 0,
        total: parseFloat(itemTotal.toFixed(2))
      };
      returnItems.push(returnItem);
      const sourceAllocations = new Map();
      for (const saleItem of sourceSale?.items || []) {
        if (String(saleItem.productId) !== String(product._id)) continue;
        for (const allocation of saleItem.stockAllocations || []) {
          const godownId = allocation.godownId || null;
          const key = godownId ? String(godownId) : 'unassigned';
          sourceAllocations.set(key, {
            godownId,
            quantity: (sourceAllocations.get(key)?.quantity || 0) + Number(allocation.quantity)
          });
        }
      }
      const remainingSaleAllocations = [...sourceAllocations.entries()].map(([key, allocation]) => ({
        godownId: allocation.godownId,
        quantity: Math.max(0, allocation.quantity -
          (returnedByLocation.get(`${String(product._id)}:${key}`) || 0))
      })).filter((allocation) => allocation.quantity > 0);
      const restored = sourceSale
        ? await restoreGodownStock({
          businessId,
          userId,
          productId: product._id,
          quantity,
          allocations: remainingSaleAllocations,
          type: 'RETURN',
          reference: returnNumber,
          notes: `Sales Return ${returnNumber} for Invoice ${invoiceNumber || sourceSale?.invoiceNumber || 'Direct'}`,
          session
        })
        : (await applyStockChangeAcrossGodowns({
          businessId,
          userId,
          productId: product._id,
          quantityChange: quantity,
          type: 'RETURN',
          reference: returnNumber,
          notes: `Sales Return ${returnNumber} for Invoice ${invoiceNumber || 'Direct'}`,
          session
        })).stockAllocations;
      returnItem.stockAllocations = restored;
      for (const allocation of restored || []) {
        const key = `${String(product._id)}:${allocation.godownId || 'unassigned'}`;
        returnedByLocation.set(key, (returnedByLocation.get(key) || 0) + Number(allocation.quantity));
      }
    }

    const effectiveCustomerId = customerId || sourceSale?.customerId || null;
    const effectiveCustomerName = customerName || sourceSale?.customerName || 'Walk-in Customer';

    const [salesReturn] = await SalesReturn.create([{
      businessId,
      returnNumber,
      saleId: saleId || null,
      invoiceNumber: invoiceNumber || '',
      customerId: effectiveCustomerId,
      customerName: effectiveCustomerName,
      items: returnItems,
      grandTotal: parseFloat(grandTotal.toFixed(2)),
      refundAmount: parseFloat(refundAmount.toFixed(2)),
      refundMode,
      reason,
      createdBy: userId
    }], { session });

    if (saleId || invoiceNumber) {
      const saleQuery = { businessId };
      if (saleId) saleQuery._id = saleId;
      else saleQuery.invoiceNumber = invoiceNumber;

      const sale = await Sale.findOne(saleQuery).session(session);
      if (sale) {
        const returnAmount = parseFloat(grandTotal.toFixed(2));
        sale.status = 'returned';
        sale.paymentStatus = 'returned';
        sale.returnedAt = new Date();
        sale.returnedBy = userId;
        sale.returnReason = reason || 'Customer return';
        sale.returnedAmount = (sale.returnedAmount || 0) + returnAmount;
        await sale.save({ session });
      }
    }

    if (effectiveCustomerId) {
      const customer = await Customer.findOne({ _id: effectiveCustomerId, businessId }).session(session);
      if (customer) {
        const creditReduction = refundMode === 'credit_adjust'
          ? parseFloat(grandTotal.toFixed(2))
          : Math.max(0, parseFloat((grandTotal - refundAmount).toFixed(2)));
        const prevBalance = customer.outstandingBalance || 0;
        const newBalance = Math.max(0, parseFloat((prevBalance - creditReduction).toFixed(2)));
        customer.outstandingBalance = newBalance;
        await customer.save({ session });

        await LedgerTransaction.create([{
          businessId,
          partyType: 'Customer',
          partyId: customer._id,
          customerId: customer._id,
          type: 'RETURN',
          debit: 0,
          credit: creditReduction,
          balance: newBalance,
          referenceId: salesReturn._id,
          referenceType: 'SalesReturn',
          referenceNumber: returnNumber,
          notes: `Sales Return ${returnNumber}${reason ? `: ${reason}` : ''}`,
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