import mongoose from 'mongoose';
import Sequence from '../models/Sequence.js';
import Purchase from '../models/Purchase.js';
import PurchaseReturn from '../models/PurchaseReturn.js';
import Product from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';
import Supplier from '../models/Supplier.js';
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
 * Atomic Purchase Processing
 */
export const processPurchase = async ({ businessId, userId, purchaseData, prefix = 'PUR-' }) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const {
      supplierId,
      supplierName,
      supplierGstin,
      supplierInvoiceNumber,
      items,
      payments = [],
      notes = ''
    } = purchaseData;

    const supplier = await Supplier.findOne({ _id: supplierId, businessId }).session(session);
    if (!supplier) throw new ApiError(404, 'Supplier not found');

    const finalSupplierInvoiceNumber = (supplierInvoiceNumber || '').trim() || await getNextSequence(businessId, 'supplier_invoice', 'VIN-', session);
    const purchaseNumber = await getNextSequence(businessId, 'purchase', prefix, session);

    let subTotal = 0;
    let totalDiscount = 0;
    let totalCgst = 0, totalSgst = 0, totalIgst = 0;
    const purchaseItems = [];

    for (const item of items) {
      const product = await Product.findOne({ _id: item.productId, businessId }).session(session);
      if (!product) throw new ApiError(404, `Product not found: ${item.productId}`);

      const itemSub = item.quantity * item.purchasePrice;
      const discAmt = itemSub * ((item.discount || 0) / 100);
      const taxable = itemSub - discAmt;
      const gstRate = item.gstRate || product.gstRate || 0;

      // Calculate taxes
      const isIGST = Boolean(item.isIGST);
      let cgst = 0, sgst = 0, igst = 0;
      if (isIGST) {
        igst = (taxable * gstRate) / 100;
      } else {
        cgst = (taxable * (gstRate / 2)) / 100;
        sgst = (taxable * (gstRate / 2)) / 100;
      }
      const totalTax = cgst + sgst + igst;
      const total = taxable + totalTax;

      subTotal += itemSub;
      totalDiscount += discAmt;
      totalCgst += cgst;
      totalSgst += sgst;
      totalIgst += igst;

      purchaseItems.push({
        productId: product._id,
        name: product.name,
        sku: product.sku,
        batchNumber: item.batchNumber || '',
        manufacturingDate: item.manufacturingDate,
        expiryDate: item.expiryDate,
        quantity: item.quantity,
        unit: item.unit || product.unitId?.name || 'pcs',
        purchasePrice: item.purchasePrice,
        sellingPrice: item.sellingPrice || product.sellingPrice,
        mrp: item.mrp || product.mrp,
        discount: item.discount || 0,
        discountAmount: parseFloat(discAmt.toFixed(2)),
        taxableAmount: parseFloat(taxable.toFixed(2)),
        gstRate,
        cgst: parseFloat(cgst.toFixed(2)),
        sgst: parseFloat(sgst.toFixed(2)),
        igst: parseFloat(igst.toFixed(2)),
        totalTax: parseFloat(totalTax.toFixed(2)),
        total: parseFloat(total.toFixed(2))
      });

      // Stock Increase
      const prevStock = product.currentStock || 0;
      const newStock = prevStock + item.quantity;
      product.currentStock = newStock;
      product.purchasePrice = item.purchasePrice;
      if (item.sellingPrice) product.sellingPrice = item.sellingPrice;
      if (item.mrp) product.mrp = item.mrp;
      if (item.batchNumber && !product.batchNumber?.includes(item.batchNumber)) {
        product.batchNumber = product.batchNumber || [];
        product.batchNumber.push(item.batchNumber);
      }
      if (item.expiryDate) product.expiryDate = item.expiryDate;
      await product.save({ session });

      // Record Stock Movement
      await StockMovement.create([{
        businessId,
        productId: product._id,
        type: 'PURCHASE',
        quantity: item.quantity,
        previousStock: prevStock,
        newStock: newStock,
        reference: purchaseNumber,
        notes: `Purchase from ${supplier.name}`,
        performedBy: userId
      }], { session });
    }

    const taxableAmount = subTotal - totalDiscount;
    const totalTax = totalCgst + totalSgst + totalIgst;
    const grandTotal = parseFloat((taxableAmount + totalTax).toFixed(2));
    const amountPaid = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const amountDue = parseFloat((grandTotal - amountPaid).toFixed(2));

    let paymentStatus = 'credit';
    if (amountDue === 0 && amountPaid > 0) paymentStatus = 'paid';
    else if (amountPaid > 0 && amountDue > 0) paymentStatus = 'partial';

    // Create Purchase Document
    const [purchase] = await Purchase.create([{
      businessId,
      purchaseNumber,
      supplierInvoiceNumber: finalSupplierInvoiceNumber,
      purchaseDate: purchaseData.purchaseDate || new Date(),
      supplierId: supplier._id,
      supplierName: supplier.name,
      supplierGstin: supplierGstin || supplier.gstin || '',
      items: purchaseItems,
      subTotal: parseFloat(subTotal.toFixed(2)),
      totalDiscount: parseFloat(totalDiscount.toFixed(2)),
      taxableAmount: parseFloat(taxableAmount.toFixed(2)),
      totalCgst: parseFloat(totalCgst.toFixed(2)),
      totalSgst: parseFloat(totalSgst.toFixed(2)),
      totalIgst: parseFloat(totalIgst.toFixed(2)),
      totalTax: parseFloat(totalTax.toFixed(2)),
      grandTotal,
      amountPaid: parseFloat(amountPaid.toFixed(2)),
      amountDue,
      paymentStatus,
      payments,
      notes,
      createdBy: userId
    }], { session });

    // Update Supplier Balance & Ledger
    const prevBalance = supplier.outstandingBalance || 0;
    const newBalance = prevBalance + amountDue;
    supplier.outstandingBalance = newBalance;
    await supplier.save({ session });

    await LedgerTransaction.create([{
      businessId,
      partyType: 'Supplier',
      partyId: supplier._id,
      supplierId: supplier._id,
      type: 'PURCHASE',
      credit: grandTotal, // We owe supplier this much
      debit: amountPaid,  // We paid this much
      balance: newBalance,
      referenceId: purchase._id,
      referenceType: 'Purchase',
      referenceNumber: purchaseNumber,
      notes: `Purchase ${purchaseNumber}`,
      createdBy: userId
    }], { session });

    await session.commitTransaction();
    session.endSession();
    return purchase;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};

/**
 * Atomic Purchase Return Processing
 */
export const processPurchaseReturn = async ({ businessId, userId, returnData, prefix = 'PRET-' }) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { supplierId, purchaseId, items, reason = '' } = returnData;
    const supplier = await Supplier.findOne({ _id: supplierId, businessId }).session(session);
    if (!supplier) throw new ApiError(404, 'Supplier not found');

    const returnNumber = await getNextSequence(businessId, 'purchase_return', prefix, session);
    let grandTotal = 0;
    const returnItems = [];

    for (const item of items) {
      const product = await Product.findOne({ _id: item.productId, businessId }).session(session);
      if (!product) throw new ApiError(404, `Product not found: ${item.productId}`);
      if (product.currentStock < item.quantity) {
        throw new ApiError(400, `Cannot return more stock than available for "${product.name}"`);
      }

      const itemTotal = item.quantity * item.purchasePrice;
      grandTotal += itemTotal;

      returnItems.push({
        productId: product._id,
        name: product.name,
        sku: product.sku,
        quantity: item.quantity,
        purchasePrice: item.purchasePrice,
        gstRate: item.gstRate || 0,
        totalTax: 0,
        total: parseFloat(itemTotal.toFixed(2))
      });

      // Decrease stock
      const prevStock = product.currentStock;
      const newStock = prevStock - item.quantity;
      product.currentStock = newStock;
      await product.save({ session });

      // Log Stock Movement
      await StockMovement.create([{
        businessId,
        productId: product._id,
        type: 'PURCHASE_RETURN',
        quantity: item.quantity,
        previousStock: prevStock,
        newStock: newStock,
        reference: returnNumber,
        notes: `Purchase Return ${returnNumber}`,
        performedBy: userId
      }], { session });
    }

    const [purchaseReturn] = await PurchaseReturn.create([{
      businessId,
      returnNumber,
      purchaseId: purchaseId || null,
      supplierId: supplier._id,
      supplierName: supplier.name,
      items: returnItems,
      grandTotal: parseFloat(grandTotal.toFixed(2)),
      reason,
      createdBy: userId
    }], { session });

    // Reduce Supplier Payable
    const prevBalance = supplier.outstandingBalance || 0;
    const newBalance = Math.max(0, prevBalance - grandTotal);
    supplier.outstandingBalance = newBalance;
    await supplier.save({ session });

    await LedgerTransaction.create([{
      businessId,
      partyType: 'Supplier',
      partyId: supplier._id,
      supplierId: supplier._id,
      type: 'RETURN',
      debit: grandTotal, // Debit decreases our payable to supplier
      credit: 0,
      balance: newBalance,
      referenceId: purchaseReturn._id,
      referenceType: 'PurchaseReturn',
      referenceNumber: returnNumber,
      notes: `Purchase Return ${returnNumber}: ${reason}`,
      createdBy: userId
    }], { session });

    await session.commitTransaction();
    session.endSession();
    return purchaseReturn;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};
