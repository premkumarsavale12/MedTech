import mongoose from 'mongoose';
import Product from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';
import { ApiError } from '../utils/apiError.js';

/**
 * Safely adjust stock and record movement.
 * @param {Object} params
 */
export const adjustStock = async ({
  productId,
  businessId,
  quantityChange, // Positive for IN, Negative for OUT
  type,
  reference = '',
  notes = '',
  userId
}) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const product = await Product.findOne({ _id: productId, businessId }).session(session);
    if (!product) {
      throw new ApiError(404, 'Product not found');
    }

    const previousStock = product.currentStock || 0;
    const newStock = previousStock + quantityChange;

    if (newStock < 0) {
      throw new ApiError(400, `Insufficient stock for product ${product.name}`);
    }

    // Update Product
    product.currentStock = newStock;
    await product.save({ session });

    // Create Movement Record
    await StockMovement.create([{
      businessId,
      productId,
      type,
      quantity: Math.abs(quantityChange), // Store absolute quantity
      previousStock,
      newStock,
      reference,
      notes,
      performedBy: userId
    }], { session });

    await session.commitTransaction();
    session.endSession();
    
    return product;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};
