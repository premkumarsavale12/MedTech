import mongoose from 'mongoose';
import { ApiError } from './apiError.js';

const movementDirections = {
  OPENING: 1,
  PURCHASE: 1,
  ADJUSTMENT_ADD: 1,
  RETURN: 1,
  SALE: -1,
  ADJUSTMENT_SUBTRACT: -1,
  PURCHASE_RETURN: -1
};

export const validateQuantity = (value) => {
  const quantity = Number(value);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new ApiError(400, 'Quantity must be a positive number');
  }
  return quantity;
};

export const validateStockChange = (quantityChange, type) => {
  const delta = Number(quantityChange);
  if (!Number.isFinite(delta) || delta === 0) {
    throw new ApiError(400, 'Quantity change must be a non-zero finite number');
  }
  if (!movementDirections[type] || Math.sign(delta) !== movementDirections[type]) {
    throw new ApiError(400, `Quantity change direction does not match ${type}`);
  }
  return delta;
};

export const planGodownAllocations = (quantity, locations) => {
  const amount = validateQuantity(quantity);
  let remaining = amount;
  const allocations = [];
  for (const location of locations) {
    const available = Number(location.available) || 0;
    if (available <= 0) continue;
    const allocated = Math.min(available, remaining);
    allocations.push({ godownId: location.godownId, quantity: allocated });
    remaining -= allocated;
    if (remaining <= 1e-9) break;
  }
  if (!allocations.length || remaining > Math.max(1e-9, amount * 1e-12)) {
    throw new ApiError(400, 'Insufficient stock across available godowns');
  }
  if (remaining > 0 && allocations.length) {
    allocations[allocations.length - 1].quantity += remaining;
  }
  return allocations;
};

export const validateObjectId = (value, label = 'ID') => {
  if (!mongoose.Types.ObjectId.isValid(value)) {
    throw new ApiError(400, `Invalid ${label}`);
  }
  return value;
};
