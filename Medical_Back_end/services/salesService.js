import mongoose from 'mongoose';
import Sequence from '../models/Sequence.js';
import Sale from '../models/Sale.js';
import Product from '../models/Product.js';
import { ApiError } from '../utils/apiError.js';
import { applyStockChangeAcrossGodowns, restoreGodownStock } from './godownStockService.js';

/**
 * Atomically generates next invoice number for a business.
 */
const getNextInvoiceNumber = async (businessId, prefix = 'INV-', session) => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const seq = await Sequence.findOneAndUpdate(
      { businessId, sequenceName: 'invoice' },
      { $inc: { currentValue: 1 } },
      { new: true, upsert: true, session }
    );
    const invoiceNumber = `${prefix}${seq.currentValue}`;
    const existingSale = await Sale.exists({
      businessId,
      invoiceNumber
    }).session(session);

    if (!existingSale) return invoiceNumber;
  }

  throw new ApiError(409, 'Unable to generate a unique invoice number. Please try again.');
};

const isInvoiceDuplicateError = (error) =>
  error?.code === 11000 &&
  (
    error?.keyPattern?.invoiceNumber ||
    error?.keyValue?.invoiceNumber ||
    error?.message?.includes('invoiceNumber')
  );

/**
 * Master sales transaction. All steps run inside a single MongoDB session.
 * If ANY step fails, the entire transaction rolls back.
 */
export const processSale = async ({
  businessId,
  userId,
  cartData,
  business,
  invoiceRetryCount = 0
}) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const {
      customerId,
      customerName,
      customerMobile,
      doctorName,
      customerGstin,
      items,
      invoiceDiscount = 0,
      invoiceDiscountPercent = 0,
      roundOff = 0,
      payments = [],
      notes = '',
      isIGST = false,
      heldInvoiceId
    } = cartData;

    let heldInvoice = null;
    if (heldInvoiceId) {
      heldInvoice = await Sale.findOne({
        _id: heldInvoiceId,
        businessId,
        status: 'on_hold'
      }).session(session);
      if (!heldInvoice) throw new ApiError(404, 'Held invoice not found or already completed');
    }

    // --- Step 1: Generate unique invoice number ---
    const invoiceNumber = await getNextInvoiceNumber(
      businessId,
      business.invoicePrefix || 'INV-',
      session
    );

    // --- Step 2: Calculate totals and build sale items ---
    let subTotal = 0;
    let totalItemDiscount = 0;
    let totalCgst = 0, totalSgst = 0, totalIgst = 0, totalCess = 0;

    const saleItems = [];

    for (const item of items) {
      const product = await Product.findOne({ _id: item.productId, businessId }).session(session);
      if (!product) throw new ApiError(404, `Product not found: ${item.productId}`);
      const quantity = Number(item.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0) throw new ApiError(400, 'Invalid sale item quantity');
      if (product.currentStock < quantity) {
        throw new ApiError(400, `Insufficient stock for "${product.name}". Available: ${product.currentStock}`);
      }

      const itemSubTotal = item.quantity * item.rate;
      const discountAmt = itemSubTotal * (item.discount / 100);
      const taxableAmt = itemSubTotal - discountAmt;
      const gstRate = item.gstRate || product.gstRate || 0;
      const cessRate = item.cess || 0;

      let cgst = 0, sgst = 0, igst = 0, cess = 0;
      if (isIGST) {
        igst = (taxableAmt * gstRate) / 100;
      } else {
        cgst = (taxableAmt * (gstRate / 2)) / 100;
        sgst = (taxableAmt * (gstRate / 2)) / 100;
      }
      cess = (taxableAmt * cessRate) / 100;
      const totalTax = cgst + sgst + igst + cess;
      const itemTotal = taxableAmt + totalTax;

      subTotal += itemSubTotal;
      totalItemDiscount += discountAmt;
      totalCgst += cgst;
      totalSgst += sgst;
      totalIgst += igst;
      totalCess += cess;

      saleItems.push({
        productId: product._id,
        name: product.name,
        sku: product.sku,
        hsnCode: item.hsnCode || product.hsnCode,
        quantity,
        unit: item.unit || 'pcs',
        mrp: product.mrp,
        rate: item.rate,
        discount: item.discount || 0,
        discountAmount: parseFloat(discountAmt.toFixed(2)),
        taxableAmount: parseFloat(taxableAmt.toFixed(2)),
        gstRate,
        cgst: parseFloat(cgst.toFixed(2)),
        sgst: parseFloat(sgst.toFixed(2)),
        igst: parseFloat(igst.toFixed(2)),
        cess: parseFloat(cess.toFixed(2)),
        totalTax: parseFloat(totalTax.toFixed(2)),
        total: parseFloat(itemTotal.toFixed(2))
      });
    }

    const taxableAmount = subTotal - totalItemDiscount - invoiceDiscount;
    const totalTax = totalCgst + totalSgst + totalIgst + totalCess;
    const grandTotal = parseFloat((taxableAmount + totalTax + roundOff).toFixed(2));
    const amountPaid = payments.reduce((sum, p) => sum + p.amount, 0);
    const amountDue = parseFloat((grandTotal - amountPaid).toFixed(2));

    let paymentStatus = 'paid';
    if (amountDue > 0 && amountPaid === 0) paymentStatus = 'credit';
    else if (amountDue > 0) paymentStatus = 'partial';

    // --- Step 3: Create Sale document ---
    const [sale] = await Sale.create([{
      businessId,
      invoiceNumber,
      invoiceDate: new Date(),
      customerId: customerId || null,
      customerName: customerName || 'Walk-in Customer',
      customerMobile: customerMobile || '',
      doctorName: doctorName || '',
      customerGstin: customerGstin || '',
      items: saleItems,
      subTotal: parseFloat(subTotal.toFixed(2)),
      totalDiscount: parseFloat((totalItemDiscount + invoiceDiscount).toFixed(2)),
      invoiceDiscount: parseFloat(invoiceDiscount),
      invoiceDiscountPercent,
      taxableAmount: parseFloat(taxableAmount.toFixed(2)),
      totalCgst: parseFloat(totalCgst.toFixed(2)),
      totalSgst: parseFloat(totalSgst.toFixed(2)),
      totalIgst: parseFloat(totalIgst.toFixed(2)),
      totalCess: parseFloat(totalCess.toFixed(2)),
      totalTax: parseFloat(totalTax.toFixed(2)),
      roundOff,
      grandTotal,
      amountPaid: parseFloat(amountPaid.toFixed(2)),
      amountDue,
      paymentStatus,
      payments,
      notes,
      status: 'active',
      createdBy: userId
    }], { session });

    // --- Step 4: Reduce stock and log StockMovement for each item ---
    for (let index = 0; index < saleItems.length; index += 1) {
      const item = saleItems[index];
      const stockChange = await applyStockChangeAcrossGodowns({
        businessId,
        userId,
        productId: item.productId,
        godownId: items[index].godownId,
        quantityChange: -item.quantity,
        type: 'SALE',
        reference: invoiceNumber,
        notes: `Sale via invoice ${invoiceNumber}`,
        session
      });
      item.stockAllocations = stockChange.stockAllocations;
      sale.items[index].stockAllocations = stockChange.stockAllocations;
    }
    sale.markModified('items');
    await sale.save({ session });

    if (heldInvoice) await heldInvoice.deleteOne({ session });

    // Manual customer entry is used; no customer account module is required.
    await session.commitTransaction();
    session.endSession();

    return sale;

  } catch (error) {
    await session.abortTransaction();
    session.endSession();

    if (isInvoiceDuplicateError(error) && invoiceRetryCount < 5) {
      await Sequence.findOneAndUpdate(
        { businessId, sequenceName: 'invoice' },
        { $inc: { currentValue: 1 } },
        { upsert: true }
      );

      return processSale({
        businessId,
        userId,
        cartData,
        business,
        invoiceRetryCount: invoiceRetryCount + 1
      });
    }

    throw error;
  }
};

export const updateSale = async ({ saleId, businessId, userId, cartData }) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const sale = await Sale.findOne({ _id: saleId, businessId }).session(session);
    if (!sale) throw new ApiError(404, 'Sale not found');
    if (sale.status !== 'active') throw new ApiError(400, 'Only active invoices can be edited');

    for (const oldItem of sale.items) {
      await restoreGodownStock({
        businessId,
        userId,
        productId: oldItem.productId,
        quantity: oldItem.quantity,
        allocations: oldItem.stockAllocations,
        type: 'RETURN',
        reference: sale.invoiceNumber,
        notes: `Restored stock while editing invoice ${sale.invoiceNumber}`,
        session
      });
    }

    const {
      customerId, customerName, customerMobile, doctorName, customerGstin,
      items, invoiceDiscount = 0, invoiceDiscountPercent = 0, roundOff = 0,
      payments = [], notes = '', isIGST = false
    } = cartData;
    if (!Array.isArray(items) || items.length === 0) throw new ApiError(400, 'At least one item is required');

    let subTotal = 0;
    let totalItemDiscount = 0;
    let totalCgst = 0, totalSgst = 0, totalIgst = 0, totalCess = 0;
    const saleItems = [];

    for (const item of items) {
      if (!Number.isFinite(item.quantity) || item.quantity < 1 || !Number.isFinite(item.rate) || item.rate < 0) {
        throw new ApiError(400, 'Invalid item quantity or rate');
      }
      const product = await Product.findOne({ _id: item.productId, businessId }).session(session);
      if (!product) throw new ApiError(404, `Product not found: ${item.productId}`);
      if (product.currentStock < item.quantity) throw new ApiError(400, `Insufficient stock for "${product.name}". Available: ${product.currentStock}`);

      const itemSubTotal = item.quantity * item.rate;
      const discountAmt = itemSubTotal * ((item.discount || 0) / 100);
      const taxableAmt = itemSubTotal - discountAmt;
      const gstRate = item.gstRate || product.gstRate || 0;
      const cessRate = item.cess || 0;
      const cgst = isIGST ? 0 : (taxableAmt * (gstRate / 2)) / 100;
      const sgst = isIGST ? 0 : (taxableAmt * (gstRate / 2)) / 100;
      const igst = isIGST ? (taxableAmt * gstRate) / 100 : 0;
      const cess = (taxableAmt * cessRate) / 100;
      const totalTax = cgst + sgst + igst + cess;

      subTotal += itemSubTotal;
      totalItemDiscount += discountAmt;
      totalCgst += cgst; totalSgst += sgst; totalIgst += igst; totalCess += cess;
      saleItems.push({
        productId: product._id, name: product.name, sku: product.sku,
        hsnCode: item.hsnCode || product.hsnCode, quantity: item.quantity,
        unit: item.unit || 'pcs', mrp: product.mrp, rate: item.rate,
        discount: item.discount || 0, discountAmount: parseFloat(discountAmt.toFixed(2)),
        taxableAmount: parseFloat(taxableAmt.toFixed(2)), gstRate,
        cgst: parseFloat(cgst.toFixed(2)), sgst: parseFloat(sgst.toFixed(2)),
        igst: parseFloat(igst.toFixed(2)), cess: parseFloat(cess.toFixed(2)),
        totalTax: parseFloat(totalTax.toFixed(2)),
        total: parseFloat((taxableAmt + totalTax).toFixed(2))
      });
    }

    const taxableAmount = subTotal - totalItemDiscount - invoiceDiscount;
    const totalTax = totalCgst + totalSgst + totalIgst + totalCess;
    const grandTotal = parseFloat((taxableAmount + totalTax + roundOff).toFixed(2));
    const amountPaid = payments.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0);
    const amountDue = parseFloat((grandTotal - amountPaid).toFixed(2));
    const paymentStatus = amountDue > 0 ? (amountPaid === 0 ? 'credit' : 'partial') : 'paid';

    Object.assign(sale, {
      customerId: customerId || null, customerName: customerName || 'Walk-in Customer',
      customerMobile: customerMobile || '', doctorName: doctorName || '', customerGstin: customerGstin || '',
      items: saleItems, subTotal: parseFloat(subTotal.toFixed(2)),
      totalDiscount: parseFloat((totalItemDiscount + invoiceDiscount).toFixed(2)),
      invoiceDiscount: parseFloat(invoiceDiscount), invoiceDiscountPercent,
      taxableAmount: parseFloat(taxableAmount.toFixed(2)), totalCgst: parseFloat(totalCgst.toFixed(2)),
      totalSgst: parseFloat(totalSgst.toFixed(2)), totalIgst: parseFloat(totalIgst.toFixed(2)),
      totalCess: parseFloat(totalCess.toFixed(2)), totalTax: parseFloat(totalTax.toFixed(2)),
      roundOff, grandTotal, amountPaid: parseFloat(amountPaid.toFixed(2)), amountDue,
      paymentStatus, payments, notes
    });
    await sale.save({ session });

    for (let index = 0; index < saleItems.length; index += 1) {
      const item = saleItems[index];
      const stockChange = await applyStockChangeAcrossGodowns({
        businessId,
        userId,
        productId: item.productId,
        godownId: items[index].godownId,
        quantityChange: -item.quantity,
        type: 'SALE',
        reference: sale.invoiceNumber,
        notes: `Updated sale via invoice ${sale.invoiceNumber}`,
        session
      });
      item.stockAllocations = stockChange.stockAllocations;
      sale.items[index].stockAllocations = stockChange.stockAllocations;
    }

    sale.markModified('items');
    await sale.save({ session });
    await session.commitTransaction();
    session.endSession();
    return sale;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};