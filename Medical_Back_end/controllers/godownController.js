import Godown from '../models/Godown.js';
import GodownStock from '../models/GodownStock.js';
import Product from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';
import User from '../models/User.js';
import { ApiError } from '../utils/apiError.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { validateObjectId } from '../utils/godownStockValidation.js';
import { allocateLegacyStock, transferGodownStock } from '../services/godownStockService.js';
import mongoose from 'mongoose';

const duplicateNameError = (error) => error?.code === 11000;
const getBusinessId = (req) => {
  if (!req.user.businessId) throw new ApiError(400, 'User is not linked to a business');
  return req.user.businessId;
};

export const listGodowns = async (req, res, next) => {
  try {
    const businessId = getBusinessId(req);
    const godowns = await Godown.find({ businessId }).sort({ isDefault: -1, name: 1 });
    res.status(200).json(new ApiResponse(200, { godowns }, 'Godowns retrieved'));
  } catch (error) { next(error); }
};

export const createGodown = async (req, res, next) => {
  try {
    const { name, location, managerName, contactNumber, isDefault = false } = req.body;
    if (!String(name || '').trim()) throw new ApiError(400, 'Godown name is required');
    const businessId = getBusinessId(req);
    const makeDefault = isDefault === true || isDefault === 'true';
    const godown = await Godown.create({
      businessId, name: String(name).trim(), location, managerName, contactNumber, isDefault: makeDefault
    });
    if (makeDefault) {
      await Godown.updateMany({ businessId, _id: { $ne: godown._id } }, { $set: { isDefault: false } });
    }
    res.status(201).json(new ApiResponse(201, { godown }, 'Godown created'));
  } catch (error) {
    if (duplicateNameError(error)) return next(new ApiError(409, 'A godown with this name already exists'));
    next(error);
  }
};

export const getGodown = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.godownId, 'godown ID');
    const businessId = getBusinessId(req);
    const godown = await Godown.findOne({ _id: id, businessId });
    if (!godown) throw new ApiError(404, 'Godown not found');
    res.status(200).json(new ApiResponse(200, { godown }, 'Godown retrieved'));
  } catch (error) { next(error); }
};

export const updateGodown = async (req, res, next) => {
  try {
    const id = validateObjectId(req.params.godownId, 'godown ID');
    const businessId = getBusinessId(req);
    const allowed = ['name', 'location', 'managerName', 'contactNumber', 'isDefault'];
    const changes = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));
    if (changes.name !== undefined) {
      changes.name = String(changes.name).trim();
      if (!changes.name) throw new ApiError(400, 'Godown name is required');
    }
    const existing = await Godown.findOne({ _id: id, businessId });
    if (!existing) throw new ApiError(404, 'Godown not found');
    if (changes.isDefault !== undefined) {
      changes.isDefault = changes.isDefault === 'true' ? true : changes.isDefault === 'false' ? false : changes.isDefault;
    }
    if (changes.isDefault === true) {
      await Godown.updateMany({ businessId }, { $set: { isDefault: false } });
    }
    const godown = await Godown.findOneAndUpdate(
      { _id: id, businessId },
      { $set: changes },
      { new: true, runValidators: true }
    );
    if (!godown) throw new ApiError(404, 'Godown not found');
    res.status(200).json(new ApiResponse(200, { godown }, 'Godown updated'));
  } catch (error) {
    if (duplicateNameError(error)) return next(new ApiError(409, 'A godown with this name already exists'));
    next(error);
  }
};

export const deleteGodown = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const id = validateObjectId(req.params.godownId, 'godown ID');
    const businessId = getBusinessId(req);
    await session.withTransaction(async () => {
      const godown = await Godown.findOneAndUpdate(
        { _id: id, businessId },
        { $inc: { stockVersion: 1 } },
        { new: true, session }
      );
      if (!godown) throw new ApiError(404, 'Godown not found');
      const balanceCount = await GodownStock.countDocuments({
        businessId, godownId: id, quantity: { $gt: 0 }
      }).session(session);
      const productCount = await Product.countDocuments({
        businessId, godownId: id
      }).session(session);
      if (balanceCount || productCount) {
        throw new ApiError(409, 'Godown still has stock or legacy product assignments; move or reassign them before deleting');
      }
      await GodownStock.deleteMany({ businessId, godownId: id }, { session });
      await Godown.deleteOne({ _id: id, businessId }, { session });
    });
    res.status(200).json(new ApiResponse(200, { godownId: id }, 'Godown deleted'));
  } catch (error) { next(error); }
  finally { await session.endSession(); }
};

export const getGodownStock = async (req, res, next) => {
  try {
    const godownId = validateObjectId(req.params.godownId, 'godown ID');
    const businessId = getBusinessId(req);
    const godown = await Godown.findOne({ _id: godownId, businessId });
    if (!godown) throw new ApiError(404, 'Godown not found');
    const [products, balances] = await Promise.all([
      Product.find({ businessId }).select('name sku currentStock minimumStock godownId'),
      GodownStock.find({ businessId }).select('productId godownId quantity')
    ]);
    const byProduct = new Map();
    balances.forEach((balance) => {
      const id = String(balance.productId);
      const entry = byProduct.get(id) || { allocated: 0, locations: new Map() };
      entry.allocated += balance.quantity;
      entry.locations.set(String(balance.godownId), balance.quantity);
      byProduct.set(id, entry);
    });
    const stock = products.map((product) => {
      const entry = byProduct.get(String(product._id)) || { allocated: 0, locations: new Map() };
      const unassignedStock = Math.max(0, product.currentStock - entry.allocated);
      const legacyStock = String(product.godownId || '') === String(godownId) ? unassignedStock : 0;
      return {
        productId: product._id,
        name: product.name,
        sku: product.sku,
        totalStock: product.currentStock,
        minimumStock: product.minimumStock,
        quantity: (entry.locations.get(String(godownId)) || 0) + legacyStock,
        unassignedStock: product.godownId ? 0 : unassignedStock
      };
    });
    res.status(200).json(new ApiResponse(200, { godown, stock }, 'Godown stock retrieved'));
  } catch (error) { next(error); }
};

export const allocateStock = async (req, res, next) => {
  try {
    const godownId = validateObjectId(req.params.godownId, 'godown ID');
    const productId = validateObjectId(req.body.productId, 'product ID');
    const result = await allocateLegacyStock({
      businessId: getBusinessId(req), userId: req.user._id, godownId, productId, quantity: req.body.quantity
    });
    res.status(200).json(new ApiResponse(200, result, 'Legacy stock assigned to godown'));
  } catch (error) { next(error); }
};

export const transferStock = async (req, res, next) => {
  try {
    const productId = validateObjectId(req.body.productId, 'product ID');
    const sourceGodownId = validateObjectId(req.body.sourceGodownId, 'source godown ID');
    const destinationGodownId = validateObjectId(req.body.destinationGodownId, 'destination godown ID');
    const result = await transferGodownStock({
      businessId: getBusinessId(req),
      userId: req.user._id,
      productId,
      sourceGodownId,
      destinationGodownId,
      quantity: req.body.quantity,
      notes: req.body.notes
    });
    res.status(200).json(new ApiResponse(200, result, 'Stock transferred successfully'));
  } catch (error) { next(error); }
};

export const listTransfers = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const query = { businessId: getBusinessId(req), type: 'TRANSFER' };
    const [movements, total] = await Promise.all([
      StockMovement.find(query)
        .populate('productId', 'name sku')
        .populate('sourceGodownId destinationGodownId', 'name')
        .populate({ path: 'performedBy', select: 'name', model: User })
        .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      StockMovement.countDocuments(query)
    ]);
    res.status(200).json(new ApiResponse(200, { movements, total, page, totalPages: Math.ceil(total / limit) }, 'Transfers retrieved'));
  } catch (error) { next(error); }
};
