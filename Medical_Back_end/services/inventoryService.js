import { applyStockChangeAcrossGodowns } from './godownStockService.js';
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
