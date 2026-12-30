import { adjustStock } from '../services/inventoryService.js';
import StockMovement from '../models/StockMovement.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { logAudit } from '../utils/auditLogger.js';

export const manualStockAdjustment = async (req, res, next) => {
  try {
    const { productId, godownId, type, quantity, notes } = req.body; // type: 'ADJUSTMENT_ADD' or 'ADJUSTMENT_SUBTRACT'
    const businessId = req.user.businessId;

    if (!['ADJUSTMENT_ADD', 'ADJUSTMENT_SUBTRACT'].includes(type)) {
      throw new ApiError(400, 'Invalid adjustment type');
    }

    const qtyChange = type === 'ADJUSTMENT_ADD' ? Number(quantity) : -Number(quantity);

    const product = await adjustStock({
      productId,
      godownId,
      businessId,
      quantityChange: qtyChange,
      type,
      notes: notes || 'Manual adjustment',
      userId: req.user._id
    });

    await logAudit({
      businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'STOCK_ADJUSTMENT',
      module: 'Inventory',
      details: `${type} ${quantity} for ${product.name} (${notes || 'Manual adjustment'})`,
      ipAddress: req.ip
    });

    res.status(200).json(new ApiResponse(200, { product }, 'Stock adjusted successfully'));
  } catch (error) {
    next(error);
  }
};

export const getStockHistory = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { productId, page = 1, limit = 20 } = req.query;

    const query = { businessId };
    if (productId) query.productId = productId;

    const movements = await StockMovement.find(query)
      .populate('productId', 'name sku')
      .populate({ path: 'performedBy', select: 'name', model: User })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const count = await StockMovement.countDocuments(query);

    res.status(200).json(new ApiResponse(200, {
      movements,
      totalPages: Math.ceil(count / limit),
      currentPage: parseInt(page),
      totalMovements: count
    }, 'Stock history retrieved'));
  } catch (error) {
    next(error);
  }
};

export const getStockValuation = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    
    const products = await Product.find({ businessId });
    
    let totalValuation = 0;
    products.forEach(p => {
      if (p.currentStock > 0) {
        totalValuation += (p.currentStock * p.purchasePrice);
      }
    });

    res.status(200).json(new ApiResponse(200, { totalValuation }, 'Valuation calculated'));
  } catch (error) {
    next(error);
  }
};