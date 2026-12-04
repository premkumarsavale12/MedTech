import mongoose from 'mongoose';
import Sequence from '../models/Sequence.js';
import Purchase from '../models/Purchase.js';
import PurchaseReturn from '../models/PurchaseReturn.js';
import Product from '../models/Product.js';
import Supplier from '../models/Supplier.js';
import LedgerTransaction from '../models/LedgerTransaction.js';
import { ApiError } from '../utils/apiError.js';
import {
  applyGodownStockChanges,
  applyStockChangeAcrossGodowns,
  resolveStockGodown
} from './godownStockService.js';

const calculatePurchaseItems = async ({ items, businessId, session }) => {
  let subTotal = 0;
  let totalDiscount = 0;
  let totalCgst = 0, totalSgst = 0, totalIgst = 0;
  const purchaseItems = [];

  if (!Array.isArray(items) || items.length === 0) {
    throw new ApiError(400, 'At least one item is required');
  }

  for (const item of items) {
    if (!Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0 ||
        !Number.isFinite(Number(item.purchasePrice)) || Number(item.purchasePrice) < 0) {
      throw new ApiError(400, 'Invalid purchase item quantity or price');
    }

    const product = await Product.findOne({ _id: item.productId, businessId }).session(session);
    if (!product) throw new ApiError(404, `Product not found: ${item.productId}`);

    const quantity = Number(item.quantity);
    const purchasePrice = Number(item.purchasePrice);
    const discount = Number(item.discount) || 0;
    if (discount < 0 || discount > 100) throw new ApiError(400, 'Discount must be between 0 and 100');
    const itemSub = quantity * purchasePrice;
    const discAmt = itemSub * (discount / 100);
    const taxable = itemSub - discAmt;
    const gstRate = Number(item.gstRate) || product.gstRate || 0;
    const isIGST = Boolean(item.isIGST);
    const cgst = isIGST ? 0 : (taxable * (gstRate / 2)) / 100;
    const sgst = isIGST ? 0 : (taxable * (gstRate / 2)) / 100;
    const igst = isIGST ? (taxable * gstRate) / 100 : 0;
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
      godownId: item.godownId,
      manufacturingDate: item.manufacturingDate,
      expiryDate: item.expiryDate,
      quantity,
      unit: item.unit || product.unitId?.name || 'pcs',
      purchasePrice,
      sellingPrice: item.sellingPrice || product.sellingPrice,
      mrp: item.mrp || product.mrp,
      discount,
      discountAmount: parseFloat(discAmt.toFixed(2)),
      taxableAmount: parseFloat(taxable.toFixed(2)),
      gstRate,
      cgst: parseFloat(cgst.toFixed(2)),
      sgst: parseFloat(sgst.toFixed(2)),
      igst: parseFloat(igst.toFixed(2)),
      totalTax: parseFloat(totalTax.toFixed(2)),
      total: parseFloat(total.toFixed(2))
    });
  }

  const taxableAmount = subTotal - totalDiscount;
  const totalTax = totalCgst + totalSgst + totalIgst;
  return {
    purchaseItems,
    subTotal: parseFloat(subTotal.toFixed(2)),
    totalDiscount: parseFloat(totalDiscount.toFixed(2)),
    taxableAmount: parseFloat(taxableAmount.toFixed(2)),
    totalCgst: parseFloat(totalCgst.toFixed(2)),
    totalSgst: parseFloat(totalSgst.toFixed(2)),
    totalIgst: parseFloat(totalIgst.toFixed(2)),
    totalTax: parseFloat(totalTax.toFixed(2)),
    grandTotal: parseFloat((taxableAmount + totalTax).toFixed(2))
  };
};

const getNextSequence = async (businessId, sequenceName, prefix, session) => {
  const seq = await Sequence.findOneAndUpdate(
    { businessId, sequenceName },
    { $inc: { currentValue: 1 } },
    { new: true, upsert: true, session }
  );
  return `${prefix}${seq.currentValue}`;
};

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
    if (!Array.isArray(items) || items.length === 0) {
      throw new ApiError(400, 'At least one item is required');
    }

    const finalSupplierInvoiceNumber = (supplierInvoiceNumber || '').trim() || await getNextSequence(businessId, 'supplier_invoice', 'VIN-', session);
    const purchaseNumber = await getNextSequence(businessId, 'purchase', prefix, session);

    let subTotal = 0;
    let totalDiscount = 0;
    let totalCgst = 0, totalSgst = 0, totalIgst = 0;
    const purchaseItems = [];

    for (const item of items) {
      const product = await Product.findOne({ _id: item.productId, businessId }).session(session);
      if (!product) throw new ApiError(404, `Product not found: ${item.productId}`);
      const quantity = Number(item.quantity);
      const purchasePrice = Number(item.purchasePrice);
      if (!Number.isFinite(quantity) || quantity <= 0 ||
          !Number.isFinite(purchasePrice) || purchasePrice < 0) {
        throw new ApiError(400, 'Invalid purchase item quantity or price');
      }

      const itemSub = quantity * purchasePrice;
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
        quantity,
        unit: item.unit || product.unitId?.name || 'pcs',
        purchasePrice,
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

      product.purchasePrice = purchasePrice;
      if (item.sellingPrice) product.sellingPrice = item.sellingPrice;
      if (item.mrp) product.mrp = item.mrp;
      if (item.batchNumber && !product.batchNumber?.includes(item.batchNumber)) {
        product.batchNumber = product.batchNumber || [];
        product.batchNumber.push(item.batchNumber);
      }
      if (item.expiryDate) product.expiryDate = item.expiryDate;
      await product.save({ session });

      const stockChange = await applyStockChangeAcrossGodowns({
        businessId,
        userId,
        productId: product._id,
        godownId: item.godownId,
        quantityChange: quantity,
        type: 'PURCHASE',
        reference: purchaseNumber,
        notes: `Purchase from ${supplier.name}`,
        session
      });
      purchaseItems[purchaseItems.length - 1].stockAllocations = stockChange.stockAllocations;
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

export const processPurchaseReturn = async ({ businessId, userId, returnData, prefix = 'PRET-' }) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { supplierId, purchaseId, items, reason = '' } = returnData;
    const supplier = await Supplier.findOne({ _id: supplierId, businessId }).session(session);
    if (!supplier) throw new ApiError(404, 'Supplier not found');
    if (!Array.isArray(items) || items.length === 0) {
      throw new ApiError(400, 'At least one item is required');
    }

    let sourcePurchase = null;
    let previousReturns = [];
    const returnedQuantities = new Map();
    if (purchaseId) {
      sourcePurchase = await Purchase.findOne({ _id: purchaseId, businessId }).session(session);
      if (!sourcePurchase) throw new ApiError(404, 'Purchase not found');
      if (String(sourcePurchase.supplierId) !== String(supplier._id)) {
        throw new ApiError(400, 'Purchase supplier does not match the selected supplier');
      }
      if (sourcePurchase.status !== 'active') throw new ApiError(400, 'Cannot return items from a cancelled purchase');

      previousReturns = await PurchaseReturn.find({ purchaseId, businessId }).session(session);
      for (const previousReturn of previousReturns) {
        for (const returnedItem of previousReturn.items) {
          const key = String(returnedItem.productId);
          returnedQuantities.set(key, (returnedQuantities.get(key) || 0) + returnedItem.quantity);
        }
      }

      const purchasedQuantities = new Map();
      for (const purchasedItem of sourcePurchase.items) {
        const key = String(purchasedItem.productId);
        purchasedQuantities.set(key, (purchasedQuantities.get(key) || 0) + purchasedItem.quantity);
      }
      for (const item of items || []) {
        const key = String(item.productId);
        const alreadyReturned = returnedQuantities.get(key) || 0;
        const currentlyReturning = (returnedQuantities.get(`new:${key}`) || 0) + Number(item.quantity);
        if (!Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0 ||
            currentlyReturning + alreadyReturned > (purchasedQuantities.get(key) || 0)) {
          throw new ApiError(400, 'Return quantity exceeds the remaining quantity on the purchase');
        }
        returnedQuantities.set(`new:${key}`, currentlyReturning);
      }
    }

    const returnNumber = await getNextSequence(businessId, 'purchase_return', prefix, session);
    let grandTotal = 0;
    const returnItems = [];

    for (const item of items) {
      const product = await Product.findOne({ _id: item.productId, businessId }).session(session);
      if (!product) throw new ApiError(404, `Product not found: ${item.productId}`);
      const sourceItem = sourcePurchase?.items.find(i => String(i.productId) === String(product._id));
      const purchasePrice = sourceItem ? sourceItem.purchasePrice : Number(item.purchasePrice);
      const quantity = Number(item.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0 ||
          !Number.isFinite(purchasePrice) || purchasePrice < 0) {
        throw new ApiError(400, 'Invalid purchase return quantity or price');
      }
      if (product.currentStock < quantity) {
        throw new ApiError(400, `Cannot return more stock than available for "${product.name}"`);
      }

      const itemTotal = quantity * purchasePrice;
      grandTotal += itemTotal;

      const returnItem = {
        productId: product._id,
        name: product.name,
        sku: product.sku,
        quantity,
        purchasePrice,
        gstRate: item.gstRate || 0,
        totalTax: 0,
        total: parseFloat(itemTotal.toFixed(2))
      };
      returnItems.push(returnItem);

      const sourceAllocations = sourceItem?.stockAllocations || [];
      const preferredGodownIds = sourceAllocations
        .filter((allocation) => allocation.godownId)
        .map((allocation) => allocation.godownId);
      const stockChange = await applyStockChangeAcrossGodowns({
        businessId,
        userId,
        productId: product._id,
        godownId: item.godownId || undefined,
        preferredGodownIds,
        quantityChange: -quantity,
        type: 'PURCHASE_RETURN',
        reference: returnNumber,
        notes: `Purchase Return ${returnNumber}`,
        session
      });
      returnItem.stockAllocations = stockChange.stockAllocations;
    }

    const [purchaseReturn] = await PurchaseReturn.create([{
      businessId,
      returnNumber,
      purchaseId: purchaseId || null,
      purchaseNumber: sourcePurchase?.purchaseNumber,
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

export const updatePurchase = async ({ purchaseId, businessId, userId, purchaseData }) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const purchase = await Purchase.findOne({ _id: purchaseId, businessId }).session(session);
    if (!purchase) throw new ApiError(404, 'Purchase not found');
    if (purchase.status !== 'active') throw new ApiError(400, 'Only active purchases can be edited');
    if (String(purchase.supplierId) !== String(purchaseData.supplierId)) {
      throw new ApiError(400, 'Supplier cannot be changed while editing a purchase');
    }
    const hasReturns = await PurchaseReturn.exists({ purchaseId: purchase._id, businessId }).session(session);
    if (hasReturns) throw new ApiError(400, 'Purchases with returns cannot be edited');

    const supplier = await Supplier.findOne({ _id: purchase.supplierId, businessId }).session(session);
    if (!supplier) throw new ApiError(404, 'Supplier not found');

    const editItems = (purchaseData.items || []).map((item, index) => {
      if (item.godownId) return item;
      const previousItem = purchase.items[index];
      if (previousItem && String(previousItem.productId) === String(item.productId)) {
        const previousAllocation = previousItem.stockAllocations?.find((allocation) => allocation.godownId);
        return { ...item, godownId: previousAllocation?.godownId };
      }
      return item;
    });
    const totals = await calculatePurchaseItems({
      items: editItems,
      businessId,
      session
    });
    const amountPaid = Number(purchase.amountPaid) || 0;
    if (totals.grandTotal < amountPaid) {
      throw new ApiError(400, 'Purchase total cannot be less than the amount already paid');
    }

    const oldQuantities = new Map();
    const productsWithUntrackedOldStock = new Set();
    const locationChanges = new Map();
    for (const item of purchase.items) {
      const key = String(item.productId);
      oldQuantities.set(key, (oldQuantities.get(key) || 0) + Number(item.quantity || 0));
      if (!item.stockAllocations?.length) {
        productsWithUntrackedOldStock.add(key);
        continue;
      }
      for (const allocation of item.stockAllocations) {
        const locationKey = `${key}:${allocation.godownId || 'unassigned'}`;
        const change = locationChanges.get(locationKey) || {
          productId: item.productId,
          godownId: allocation.godownId || null,
          delta: 0
        };
        change.delta -= Number(allocation.quantity) || 0;
        locationChanges.set(locationKey, change);
      }
    }
    for (const item of totals.purchaseItems) {
      const key = String(item.productId);
      if (productsWithUntrackedOldStock.has(key)) {
        const stockChange = await applyStockChangeAcrossGodowns({
          businessId,
          userId,
          productId: item.productId,
          godownId: item.godownId,
          quantityChange: Number(item.quantity),
          type: 'PURCHASE',
          reference: purchase.purchaseNumber,
          notes: `Purchase ${purchase.purchaseNumber} edited`,
          session
        });
        item.stockAllocations = stockChange.stockAllocations;
        continue;
      }
      const godownId = await resolveStockGodown({
        businessId,
        productId: item.productId,
        godownId: item.godownId,
        session
      });
      item.stockAllocations = [{ godownId, quantity: Number(item.quantity) }];
      if (productsWithUntrackedOldStock.has(key)) continue;
      const locationKey = `${key}:${godownId || 'unassigned'}`;
      const change = locationChanges.get(locationKey) || {
        productId: item.productId,
        godownId,
        delta: 0
      };
      change.delta += Number(item.quantity);
      locationChanges.set(locationKey, change);
    }

    for (const item of totals.purchaseItems) {
      const { productId } = item;
      const key = String(productId);
      const product = await Product.findOne({ _id: productId, businessId }).session(session);
      if (!product) throw new ApiError(404, `Product not found: ${productId}`);
      const latestItem = [...totals.purchaseItems].reverse().find((candidate) => String(candidate.productId) === key);
      product.purchasePrice = latestItem.purchasePrice;
      if (latestItem.sellingPrice) product.sellingPrice = latestItem.sellingPrice;
      if (latestItem.mrp) product.mrp = latestItem.mrp;
      await product.save({ session });
    }

    for (const key of productsWithUntrackedOldStock) {
      const productId = totals.purchaseItems.find((item) => String(item.productId) === key)?.productId ||
        purchase.items.find((item) => String(item.productId) === key)?.productId;
      const quantity = oldQuantities.get(key) || 0;
      if (!quantity) continue;
      const preferredGodownIds = totals.purchaseItems
        .filter((item) => String(item.productId) === key)
        .map((item) => item.stockAllocations?.[0]?.godownId)
        .filter(Boolean);
      await applyStockChangeAcrossGodowns({
        businessId,
        userId,
        productId,
        quantityChange: -quantity,
        type: 'PURCHASE_RETURN',
        preferredGodownIds,
        reference: purchase.purchaseNumber,
        notes: `Purchase ${purchase.purchaseNumber} edited`,
        session
      });
    }
    const groupedChanges = [...locationChanges.values()]
      .filter((change) => !productsWithUntrackedOldStock.has(String(change.productId)) && change.delta !== 0)
      .map((change) => ({
        businessId,
        userId,
        productId: change.productId,
        godownId: change.godownId,
        quantityChange: change.delta,
        type: change.delta > 0 ? 'PURCHASE' : 'PURCHASE_RETURN',
        reference: purchase.purchaseNumber,
        notes: `Purchase ${purchase.purchaseNumber} edited`
      }))
      .sort((a, b) => Number(b.quantityChange > 0) - Number(a.quantityChange > 0));
    if (groupedChanges.length) await applyGodownStockChanges({ changes: groupedChanges, session });

    const oldDue = Number(purchase.amountDue) || 0;
    const amountDue = parseFloat((totals.grandTotal - amountPaid).toFixed(2));
    const balanceBefore = Number(supplier.outstandingBalance) || 0;
    const balanceAfter = Math.max(0, balanceBefore + amountDue - oldDue);
    supplier.outstandingBalance = balanceAfter;
    await supplier.save({ session });

    const balanceChange = parseFloat((balanceAfter - balanceBefore).toFixed(2));
    if (balanceChange !== 0) {
      await LedgerTransaction.create([{
        businessId,
        partyType: 'Supplier',
        partyId: supplier._id,
        supplierId: supplier._id,
        type: 'ADJUSTMENT',
        debit: balanceChange < 0 ? Math.abs(balanceChange) : 0,
        credit: balanceChange > 0 ? balanceChange : 0,
        balance: balanceAfter,
        referenceId: purchase._id,
        referenceType: 'PurchaseEdit',
        referenceNumber: purchase.purchaseNumber,
        notes: `Purchase ${purchase.purchaseNumber} edited`,
        createdBy: userId
      }], { session });
    }

    Object.assign(purchase, totals, {
      items: totals.purchaseItems,
      supplierInvoiceNumber: purchaseData.supplierInvoiceNumber ?? purchase.supplierInvoiceNumber,
      purchaseDate: purchaseData.purchaseDate || purchase.purchaseDate,
      supplierGstin: purchaseData.supplierGstin ?? purchase.supplierGstin,
      amountPaid,
      amountDue,
      paymentStatus: amountDue === 0 ? 'paid' : amountPaid > 0 ? 'partial' : 'credit',
      notes: purchaseData.notes ?? purchase.notes
    });
    await purchase.save({ session });

    await session.commitTransaction();
    session.endSession();
    return purchase;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};

export const cancelPurchase = async ({ purchaseId, businessId, userId }) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const purchase = await Purchase.findOne({ _id: purchaseId, businessId }).session(session);
    if (!purchase) throw new ApiError(404, 'Purchase not found');
    if (purchase.status !== 'active') throw new ApiError(400, 'Purchase is already cancelled');
    if ((purchase.payments || []).length > 0 || (Number(purchase.amountPaid) || 0) > 0) {
      throw new ApiError(400, 'A purchase with recorded payments cannot be cancelled');
    }
    const hasReturns = await PurchaseReturn.exists({ purchaseId: purchase._id, businessId }).session(session);
    if (hasReturns) throw new ApiError(400, 'A purchase with returns cannot be cancelled');

    const supplier = await Supplier.findOne({ _id: purchase.supplierId, businessId }).session(session);
    if (!supplier) throw new ApiError(404, 'Supplier not found');

    const quantities = new Map();
    for (const item of purchase.items) {
      const key = String(item.productId);
      const current = quantities.get(key) || { productId: item.productId, quantity: 0, preferredGodownIds: [] };
      current.quantity += item.quantity;
      for (const allocation of item.stockAllocations || []) {
        if (allocation.godownId && !current.preferredGodownIds.some((id) => String(id) === String(allocation.godownId))) {
          current.preferredGodownIds.push(allocation.godownId);
        }
      }
      quantities.set(key, current);
    }
    for (const { productId, quantity, preferredGodownIds } of quantities.values()) {
      const product = await Product.findOne({ _id: productId, businessId }).session(session);
      if (!product) throw new ApiError(404, `Product not found: ${productId}`);
      await applyStockChangeAcrossGodowns({
        businessId,
        userId,
        productId,
        quantityChange: -quantity,
        type: 'PURCHASE_RETURN',
        preferredGodownIds,
        reference: purchase.purchaseNumber,
        notes: `Cancelled purchase ${purchase.purchaseNumber}`,
        session
      });
    }

    const amountDue = Number(purchase.amountDue) || 0;
    const balanceBefore = Number(supplier.outstandingBalance) || 0;
    const balanceAfter = Math.max(0, balanceBefore - amountDue);
    supplier.outstandingBalance = balanceAfter;
    await supplier.save({ session });

    await LedgerTransaction.create([{
      businessId,
      partyType: 'Supplier',
      partyId: supplier._id,
      supplierId: supplier._id,
      type: 'ADJUSTMENT',
      debit: parseFloat((balanceBefore - balanceAfter).toFixed(2)),
      credit: 0,
      balance: balanceAfter,
      referenceId: purchase._id,
      referenceType: 'PurchaseCancellation',
      referenceNumber: purchase.purchaseNumber,
      notes: `Cancelled purchase ${purchase.purchaseNumber}`,
      createdBy: userId
    }], { session });

    purchase.status = 'cancelled';
    purchase.paymentStatus = 'cancelled';
    await purchase.save({ session });

    await session.commitTransaction();
    session.endSession();
    return purchase;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};