import mongoose from 'mongoose';
import Godown from '../models/Godown.js';
import GodownStock from '../models/GodownStock.js';
import Product from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';
import { ApiError } from '../utils/apiError.js';
import {
  planGodownAllocations,
  validateQuantity,
  validateStockChange
} from '../utils/godownStockValidation.js';

const ownedGodown = async (godownId, businessId, session) => {
  if (!businessId) throw new ApiError(400, 'User is not linked to a business');
  const godown = await Godown.findOne({ _id: godownId, businessId }).session(session);
  if (!godown) throw new ApiError(404, 'Godown not found');
  return godown;
};

const ownedProduct = async (productId, businessId, session) => {
  if (!businessId) throw new ApiError(400, 'User is not linked to a business');
  const product = await Product.findOne({ _id: productId, businessId }).session(session);
  if (!product) throw new ApiError(404, 'Product not found');
  return product;
};

const lockGodown = async (godown, session) => Godown.updateOne(
  { _id: godown._id, businessId: godown.businessId },
  { $inc: { stockVersion: 1 } },
  { session }
);

const getBalances = async (productId, businessId, session) => GodownStock.find({ productId, businessId }).session(session);

const getUnallocatedQuantity = (product, balances) => {
  const allocated = balances.reduce((sum, balance) => sum + balance.quantity, 0);
  const unallocated = (Number(product.currentStock) || 0) - allocated;
  if (unallocated < 0) {
    throw new ApiError(409, 'Location balances exceed total product stock; reconcile inventory before proceeding');
  }
  return unallocated;
};

const createMovement = async (movement, session) => StockMovement.create([movement], { session });

const mutationTypes = new Set([
  'OPENING', 'PURCHASE', 'SALE', 'ADJUSTMENT_ADD', 'ADJUSTMENT_SUBTRACT', 'RETURN', 'PURCHASE_RETURN'
]);

const applyStockChangeInSession = async ({
  businessId, userId, productId, godownId, quantityChange, type, reference = '', notes = '',
  allowUnassigned = false, forceUnassigned = false
}, session) => {
  if (!mutationTypes.has(type)) throw new ApiError(400, 'Unsupported stock movement type');
  const delta = validateStockChange(quantityChange, type);

  const product = await ownedProduct(productId, businessId, session);
  const godown = forceUnassigned
    ? null
    : godownId
    ? await ownedGodown(godownId, businessId, session)
    : (product.godownId
      ? await ownedGodown(product.godownId, businessId, session)
      : await Godown.findOne({ businessId, isDefault: true }).session(session));
  if (!godown && !allowUnassigned) {
    throw new ApiError(400, 'Choose a godown or configure a default godown before changing located stock');
  }

  if (godown) await lockGodown(godown, session);
  await Product.updateOne({ _id: product._id, businessId }, { $inc: { locationStockVersion: 1 } }, { session });
  const balances = await getBalances(product._id, businessId, session);
  const unallocated = getUnallocatedQuantity(product, balances);
  let balance = godown && balances.find((item) => String(item.godownId) === String(godown._id));

  if (godown && String(product.godownId || '') === String(godown._id) && unallocated > 0) {
    await GodownStock.findOneAndUpdate(
      { businessId, productId: product._id, godownId: godown._id },
      { $inc: { quantity: unallocated }, $setOnInsert: { businessId, productId: product._id, godownId: godown._id } },
      { new: true, upsert: true, session, setDefaultsOnInsert: true }
    );
    balance = await GodownStock.findOne({
      businessId, productId: product._id, godownId: godown._id
    }).session(session);
  }

  const currentLocationStock = balance?.quantity || 0;
  const currentTotalStock = Number(product.currentStock) || 0;
  const availableUnassigned = godown
    ? (String(product.godownId || '') !== String(godown._id) ? unallocated : 0)
    : unallocated;
  if ((godown && currentLocationStock + delta < 0) ||
      (!godown && delta < 0 && availableUnassigned < Math.abs(delta)) ||
      currentTotalStock + delta < 0) {
    throw new ApiError(400, `Insufficient stock for product ${product.name}${godown ? ` in ${godown.name}` : ''}`);
  }

  if (godown && balance) {
    const updated = await GodownStock.updateOne(
      { _id: balance._id, quantity: { $gte: delta < 0 ? Math.abs(delta) : 0 } },
      { $inc: { quantity: delta } },
      { session }
    );
    if (updated.modifiedCount !== 1) throw new ApiError(409, 'Location stock changed during update; please retry');
  } else if (godown) {
    await GodownStock.create([{
      businessId, productId: product._id, godownId: godown._id, quantity: delta
    }], { session });
  }

  const updatedProduct = await Product.findOneAndUpdate(
    { _id: product._id, businessId, currentStock: { $gte: delta < 0 ? Math.abs(delta) : 0 } },
    { $inc: { currentStock: delta } },
    { new: true, session }
  );
  if (!updatedProduct) throw new ApiError(409, 'Aggregate stock changed during update; please retry');

  await createMovement({
    businessId,
    productId: product._id,
    type,
    quantity: Math.abs(delta),
    previousStock: currentTotalStock,
    newStock: currentTotalStock + delta,
    destinationGodownId: delta > 0 ? godown?._id : undefined,
    sourceGodownId: delta < 0 ? godown?._id : undefined,
    previousLocationStock: godown ? currentLocationStock : undefined,
    newLocationStock: godown ? currentLocationStock + delta : undefined,
    reference,
    notes,
    performedBy: userId
  }, session);
  return { product: updatedProduct, godown: godown || null, godownStock: godown ? currentLocationStock + delta : null };
};

/**
 * Apply a non-transfer inventory mutation to both a godown balance and Product.currentStock.
 * Pass an existing mongoose session to include it in a caller's transaction; otherwise this
 * helper owns and commits a transaction. quantityChange is signed (+in / -out).
 */
export const applyGodownStockChange = async (params) => {
  if (params.session) return applyStockChangeInSession(params, params.session);
  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      result = await applyStockChangeInSession(params, session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

export const resolveStockGodown = async ({ businessId, productId, godownId, session }) => {
  const product = await ownedProduct(productId, businessId, session);
  if (godownId) return (await ownedGodown(godownId, businessId, session))._id;
  if (product.godownId) {
    const assigned = await Godown.findOne({ _id: product.godownId, businessId }).session(session);
    if (assigned) return assigned._id;
  }
  const defaultGodown = await Godown.findOne({ businessId, isDefault: true }).session(session);
  if (defaultGodown) return defaultGodown._id;
  const firstGodown = await Godown.findOne({ businessId }).sort({ name: 1 }).session(session);
  return firstGodown?._id || null;
};

export const applyGodownStockChanges = async ({ changes, session }) => {
  if (!session) throw new ApiError(400, 'A transaction session is required for grouped stock changes');
  const results = [];
  for (const change of changes) {
    if (change.godownId && !await Godown.exists({
      _id: change.godownId, businessId: change.businessId
    }).session(session)) {
      results.push(await applyStockChangeAcrossGodowns({
        ...change,
        preferredGodownIds: [change.godownId],
        session
      }));
      continue;
    }
    try {
      results.push(await applyStockChangeInSession({
        ...change,
        allowUnassigned: !change.godownId,
        forceUnassigned: !change.godownId
      }, session));
    } catch (error) {
      if (change.quantityChange >= 0 || !change.godownId ||
          error.statusCode !== 400 || !error.message.startsWith('Insufficient stock for product')) {
        throw error;
      }
      results.push(await applyStockChangeAcrossGodowns({
        ...change,
        preferredGodownIds: [change.godownId],
        session
      }));
    }
  }
  return results;
};

export const restoreGodownStock = async ({
  businessId, userId, productId, quantity, allocations, type = 'RETURN',
  reference = '', notes = '', session
}) => {
  if (!session) throw new ApiError(400, 'A transaction session is required to restore stock');
  const amount = validateQuantity(quantity);
  const recorded = (allocations || []).filter((allocation) => Number(allocation.quantity) > 0);
  if (!recorded.length) {
    const result = await applyStockChangeAcrossGodowns({
      businessId, userId, productId, quantityChange: amount, type, reference, notes, session
    });
    return result.stockAllocations || [{ godownId: result.godown?._id || null, quantity: amount }];
  }

  const changes = [];
  let left = amount;
  for (const allocation of recorded) {
    if (left <= 1e-9) break;
    const quantityToRestore = Math.min(Number(allocation.quantity), left);
    if (quantityToRestore > 0) {
      let locationId = allocation.godownId || null;
      if (locationId) {
        const exists = await Godown.exists({ _id: locationId, businessId }).session(session);
        if (!exists) locationId = await resolveStockGodown({ businessId, productId, session });
      }
      changes.push({
        businessId,
        userId,
        productId,
        godownId: locationId,
        quantityChange: quantityToRestore,
        type,
        reference,
        notes
      });
      left -= quantityToRestore;
    }
  }
  const results = await applyGodownStockChanges({ changes, session });
  const restored = results.map((result, index) => ({
    godownId: result.godown?._id || changes[index].godownId || null,
    quantity: changes[index].quantityChange
  }));
  if (left > 1e-9) {
    const extra = await applyStockChangeAcrossGodowns({
      businessId, userId, productId, quantityChange: left, type, reference, notes, session
    });
    restored.push(...(extra.stockAllocations || []));
  }
  return restored;
};

const assignUnlocatedStockInSession = async ({
  businessId, userId, productId, godownId, quantity, notes = 'Assigned unlocated stock to a godown'
}, session) => {
  const amount = validateQuantity(quantity);
  const product = await ownedProduct(productId, businessId, session);
  const godown = await ownedGodown(godownId, businessId, session);
  await lockGodown(godown, session);
  await Product.updateOne({ _id: product._id, businessId }, { $inc: { locationStockVersion: 1 } }, { session });
  if (product.godownId) {
    throw new ApiError(400, 'This product has a legacy godown assignment; use that godown or transfer its stock');
  }
  const balances = await getBalances(product._id, businessId, session);
  const unallocated = getUnallocatedQuantity(product, balances);
  if (unallocated < amount) throw new ApiError(400, 'Requested quantity exceeds unassigned legacy stock');
  const balance = await GodownStock.findOneAndUpdate(
    { businessId, productId: product._id, godownId: godown._id },
    { $inc: { quantity: amount }, $setOnInsert: { businessId, productId: product._id, godownId: godown._id } },
    { new: true, upsert: true, session, setDefaultsOnInsert: true }
  );
  await createMovement({
    businessId,
    productId,
    type: 'LOCATION_ASSIGNMENT',
    quantity: amount,
    previousStock: product.currentStock,
    newStock: product.currentStock,
    destinationGodownId: godown._id,
    previousDestinationStock: balance.quantity - amount,
    newDestinationStock: balance.quantity,
    notes,
    performedBy: userId
  }, session);
  return balance;
};

/**
 * Apply a signed stock change. For outgoing changes without a selected location,
 * consume the preferred location first and then other owned godowns. Unlocated legacy
 * stock is explicitly assigned to the default location before it is consumed.
 */
export const applyStockChangeAcrossGodowns = async (params) => {
  if (!params.session) {
    const transactionSession = await mongoose.startSession();
    let result;
    try {
      await transactionSession.withTransaction(async () => {
        result = await applyStockChangeAcrossGodowns({ ...params, session: transactionSession });
      });
      return result;
    } finally {
      await transactionSession.endSession();
    }
  }
  const {
    businessId, userId, productId, quantityChange, type, godownId,
    preferredGodownIds = [], reference = '', notes = '', session
  } = params;
  const delta = validateStockChange(quantityChange, type);

  if (delta > 0) {
    const product = await ownedProduct(productId, businessId, session);
    const preferred = !godownId && preferredGodownIds[0]
      ? await Godown.findOne({ _id: preferredGodownIds[0], businessId }).session(session)
      : null;
    const resolvedGodown = godownId
      ? (await ownedGodown(godownId, businessId, session))._id
      : preferred?._id || await resolveStockGodown({ businessId, productId, session });
    const result = await applyStockChangeInSession({
      businessId, userId, productId, godownId: resolvedGodown, quantityChange: delta,
      type, reference, notes, allowUnassigned: true
    }, session);
    return {
      ...result,
      stockAllocations: [{ godownId: result.godown?._id || null, quantity: delta }]
    };
  }

  if (godownId) {
    const result = await applyStockChangeInSession({
      businessId, userId, productId, godownId, quantityChange: delta, type, reference, notes
    }, session);
    return { ...result, stockAllocations: [{ godownId, quantity: Math.abs(delta) }] };
  }

  const product = await ownedProduct(productId, businessId, session);
  const godowns = await Godown.find({ businessId }).session(session);
  if (!godowns.length) {
    const result = await applyStockChangeInSession({
      businessId, userId, productId, quantityChange: delta, type, reference, notes, allowUnassigned: true
    }, session);
    return { ...result, stockAllocations: [{ godownId: null, quantity: Math.abs(delta) }] };
  }

  const orderedGodowns = [...godowns].sort((a, b) => {
    const priority = (godown) => {
      const preferredIndex = preferredGodownIds.findIndex((id) => String(id) === String(godown._id));
      if (preferredIndex >= 0) return preferredIndex;
      const preferredOffset = preferredGodownIds.length;
      if (String(godown._id) === String(product.godownId || '')) return preferredOffset;
      if (godown.isDefault) return preferredOffset + 1;
      return preferredOffset + 2;
    };
    return priority(a) - priority(b) || a.name.localeCompare(b.name);
  });
  for (const godown of [...godowns].sort((a, b) => String(a._id).localeCompare(String(b._id)))) {
    await lockGodown(godown, session);
  }
  await Product.updateOne({ _id: product._id, businessId }, { $inc: { locationStockVersion: 1 } }, { session });
  let balances = await getBalances(product._id, businessId, session);
  let unallocated = getUnallocatedQuantity(product, balances);

  const primaryGodown = orderedGodowns.find((godown) => String(godown._id) === String(product.godownId || ''));
  const assignmentGodown = primaryGodown || orderedGodowns.find((godown) => godown.isDefault) || orderedGodowns[0];
  if (!primaryGodown && unallocated > 0) {
    const allocatedToLocations = balances.reduce((sum, balance) => sum + balance.quantity, 0);
    const requiredFromUnallocated = Math.min(unallocated, Math.max(0, Math.abs(delta) - allocatedToLocations));
    if (requiredFromUnallocated > 0) {
      await assignUnlocatedStockInSession({
        businessId,
        userId,
        productId,
        godownId: assignmentGodown._id,
        quantity: requiredFromUnallocated,
        notes: `Assigned legacy stock to ${assignmentGodown.name} for ${type.toLowerCase()}`
      }, session);
      balances = await getBalances(product._id, businessId, session);
      unallocated = getUnallocatedQuantity(product, balances);
    }
  }

  const balanceByGodown = new Map(balances.map((balance) => [String(balance.godownId), balance.quantity]));
  const capacities = orderedGodowns.map((godown) => ({
    godownId: godown._id,
    available: (balanceByGodown.get(String(godown._id)) || 0) +
      (primaryGodown && String(godown._id) === String(primaryGodown._id) ? unallocated : 0)
  }));
  const allocations = planGodownAllocations(Math.abs(delta), capacities);
  const results = [];
  for (const allocation of allocations) {
    results.push(await applyStockChangeInSession({
      businessId,
      userId,
      productId,
      godownId: allocation.godownId,
      quantityChange: -allocation.quantity,
      type,
      reference,
      notes
    }, session));
  }
  return {
    product: results[results.length - 1]?.product || product,
    stockAllocations: allocations,
    results
  };
};

export const transferGodownStock = async ({
  businessId, userId, productId, sourceGodownId, destinationGodownId, quantity, notes
}) => {
  const amount = validateQuantity(quantity);
  if (String(sourceGodownId) === String(destinationGodownId)) {
    throw new ApiError(400, 'Source and destination godowns must be different');
  }

  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      const product = await ownedProduct(productId, businessId, session);
      const sourceGodown = await ownedGodown(sourceGodownId, businessId, session);
      const destinationGodown = await ownedGodown(destinationGodownId, businessId, session);
      const lockedGodowns = [sourceGodown, destinationGodown].sort((a, b) => String(a._id).localeCompare(String(b._id)));
      for (const godown of lockedGodowns) await lockGodown(godown, session);
      await Product.updateOne(
        { _id: product._id, businessId },
        { $inc: { locationStockVersion: 1 } },
        { session }
      );
      const balances = await getBalances(product._id, businessId, session);
      const unallocated = getUnallocatedQuantity(product, balances);
      let sourceBalance = balances.find((balance) => String(balance.godownId) === String(sourceGodownId));
      const destinationBalance = balances.find((balance) => String(balance.godownId) === String(destinationGodownId));

      // Older products only have an aggregate balance. Honor their configured godown,
      // and leave products with no configured godown unassigned until explicitly allocated.
      if (String(product.godownId || '') === String(sourceGodownId) && unallocated > 0) {
        await GodownStock.findOneAndUpdate(
          { businessId, productId: product._id, godownId: sourceGodownId },
          { $inc: { quantity: unallocated }, $setOnInsert: { businessId, productId: product._id, godownId: sourceGodownId } },
          { new: true, upsert: true, session, setDefaultsOnInsert: true }
        );
        sourceBalance = await GodownStock.findOne({
          businessId, productId: product._id, godownId: sourceGodownId
        }).session(session);
      }

      if (!sourceBalance || sourceBalance.quantity < amount) {
        throw new ApiError(400, 'Insufficient stock in the selected source godown');
      }

      const sourceAfter = sourceBalance.quantity - amount;
      const destinationBefore = destinationBalance?.quantity || 0;
      const sourceUpdate = await GodownStock.updateOne(
        { _id: sourceBalance._id, quantity: { $gte: amount } },
        { $inc: { quantity: -amount } },
        { session }
      );
      if (sourceUpdate.modifiedCount !== 1) {
        throw new ApiError(409, 'Source stock changed during transfer; please retry');
      }

      if (destinationBalance) {
        await GodownStock.updateOne({ _id: destinationBalance._id }, { $inc: { quantity: amount } }, { session });
      } else {
        await GodownStock.create([{
          businessId, productId: product._id, godownId: destinationGodown._id, quantity: amount
        }], { session });
      }

      await createMovement({
        businessId,
        productId: product._id,
        type: 'TRANSFER',
        quantity: amount,
        previousStock: product.currentStock,
        newStock: product.currentStock,
        sourceGodownId: sourceGodown._id,
        destinationGodownId: destinationGodown._id,
        previousLocationStock: sourceBalance.quantity,
        newLocationStock: sourceAfter,
        previousDestinationStock: destinationBefore,
        newDestinationStock: destinationBefore + amount,
        notes: notes || `Transferred from ${sourceGodown.name} to ${destinationGodown.name}`,
        performedBy: userId
      }, session);
      result = {
        product,
        sourceGodown,
        destinationGodown,
        quantity: amount,
        sourceStock: sourceAfter,
        destinationStock: destinationBefore + amount
      };
    });
    return result;
  } finally {
    await session.endSession();
  }
};

export const allocateLegacyStock = async ({ businessId, userId, productId, godownId, quantity }) => {
  const amount = validateQuantity(quantity);
  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      const product = await ownedProduct(productId, businessId, session);
      const godown = await ownedGodown(godownId, businessId, session);
      await lockGodown(godown, session);
      await Product.updateOne(
        { _id: product._id, businessId },
        { $inc: { locationStockVersion: 1 } },
        { session }
      );
      if (product.godownId) {
        throw new ApiError(400, 'This product has a legacy godown assignment; transfer its stock from that godown instead');
      }
      const balances = await getBalances(product._id, businessId, session);
      const unallocated = getUnallocatedQuantity(product, balances);
      if (unallocated < amount) {
        throw new ApiError(400, 'Requested quantity exceeds unassigned legacy stock');
      }
      const balance = await GodownStock.findOneAndUpdate(
        { businessId, productId: product._id, godownId: godown._id },
        { $inc: { quantity: amount }, $setOnInsert: { businessId, productId: product._id, godownId: godown._id } },
        { new: true, upsert: true, session, setDefaultsOnInsert: true }
      );
      await createMovement({
        businessId,
        productId: product._id,
        type: 'LOCATION_ASSIGNMENT',
        quantity: amount,
        previousStock: product.currentStock,
        newStock: product.currentStock,
        destinationGodownId: godown._id,
        previousDestinationStock: balance.quantity - amount,
        newDestinationStock: balance.quantity,
        notes: 'Assigned previously unlocated legacy stock to a godown',
        performedBy: userId
      }, session);
      result = { product, godown, quantity: amount, godownStock: balance.quantity };
    });
    return result;
  } finally {
    await session.endSession();
  }
};
