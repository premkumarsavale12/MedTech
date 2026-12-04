import { applyStockChangeAcrossGodowns } from './godownStockService.js';

/**
 * Safely adjust aggregate and location stock and record the corresponding movement.
 * A negative adjustment is allocated across godowns when no location is specified.
 */
export const adjustStock = async ({
  productId,
  businessId,
  quantityChange,
  type,
  reference = '',
  notes = '',
  userId,
  godownId,
  session
}) => {
  const result = await applyStockChangeAcrossGodowns({
    productId,
    businessId,
    quantityChange,
    type,
    reference,
    notes,
    userId,
    godownId,
    session
  });
  return result.product;
};
