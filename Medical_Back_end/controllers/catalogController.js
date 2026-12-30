import Category from '../models/Category.js';
import Brand from '../models/Brand.js';
import Unit from '../models/Unit.js';
import Product from '../models/Product.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const MASTER_CONFIG = {
  category: {
    model: Category,
    label: 'Category',
    pluralKey: 'categories',
    singleKey: 'category',
    productFields: ['categoryId', 'subCategoryId'],
    hasShortName: false
  },
  brand: {
    model: Brand,
    label: 'Brand',
    pluralKey: 'brands',
    singleKey: 'brand',
    productFields: ['brandId'],
    hasShortName: false
  },
  unit: {
    model: Unit,
    label: 'Unit',
    pluralKey: 'units',
    singleKey: 'unit',
    productFields: ['unitId'],
    hasShortName: true
  }
};

const listMaster = (type) => async (req, res, next) => {
  try {
    const config = MASTER_CONFIG[type];
    const businessId = req.user.businessId;
    const search = req.query.search?.trim();

    const query = { businessId };
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      query.$or = config.hasShortName
        ? [{ name: regex }, { shortName: regex }]
        : [{ name: regex }];
    }

    const items = await config.model.find(query).sort({ name: 1 });
    res.status(200).json(
      new ApiResponse(200, { [config.pluralKey]: items }, `${config.label} list retrieved`)
    );
  } catch (error) {
    next(error);
  }
};

const createMaster = (type) => async (req, res, next) => {
  try {
    const config = MASTER_CONFIG[type];
    const businessId = req.user.businessId;
    if (!businessId) throw new ApiError(400, 'User is not linked to a business');

    const name = req.body?.name?.trim();
    if (!name) throw new ApiError(400, `${config.label} name is required`);

    const duplicate = await config.model.findOne({
      businessId,
      name: new RegExp(`^${escapeRegex(name)}$`, 'i')
    });
    if (duplicate) {
      throw new ApiError(400, `${config.label} "${name}" already exists`);
    }

    const payload = { name, businessId };
    if (config.hasShortName) {
      const shortName = req.body?.shortName?.trim();
      if (!shortName) throw new ApiError(400, 'Unit short name is required');
      payload.shortName = shortName;
    }

    const item = await config.model.create(payload);
    res.status(201).json(
      new ApiResponse(201, { [config.singleKey]: item }, `${config.label} created successfully`)
    );
  } catch (error) {
    next(error);
  }
};

const updateMaster = (type) => async (req, res, next) => {
  try {
    const config = MASTER_CONFIG[type];
    const businessId = req.user.businessId;
    const { id } = req.params;

    const existing = await config.model.findOne({ _id: id, businessId });
    if (!existing) throw new ApiError(404, `${config.label} not found`);

    const name = req.body?.name?.trim();
    if (!name) throw new ApiError(400, `${config.label} name is required`);

    const duplicate = await config.model.findOne({
      _id: { $ne: id },
      businessId,
      name: new RegExp(`^${escapeRegex(name)}$`, 'i')
    });
    if (duplicate) {
      throw new ApiError(400, `${config.label} "${name}" already exists`);
    }

    existing.name = name;
    if (config.hasShortName) {
      const shortName = req.body?.shortName?.trim();
      if (!shortName) throw new ApiError(400, 'Unit short name is required');
      existing.shortName = shortName;
    }

    await existing.save();
    res.status(200).json(
      new ApiResponse(200, { [config.singleKey]: existing }, `${config.label} updated successfully`)
    );
  } catch (error) {
    next(error);
  }
};

const deleteMaster = (type) => async (req, res, next) => {
  try {
    const config = MASTER_CONFIG[type];
    const businessId = req.user.businessId;
    const { id } = req.params;

    const inUseCount = await Product.countDocuments({
      businessId,
      $or: config.productFields.map((field) => ({ [field]: id }))
    });
    if (inUseCount > 0) {
      throw new ApiError(
        400,
        `Cannot delete ${config.label.toLowerCase()} because it is used by ${inUseCount} product(s)`
      );
    }

    const deleted = await config.model.findOneAndDelete({ _id: id, businessId });
    if (!deleted) throw new ApiError(404, `${config.label} not found`);

    res.status(200).json(new ApiResponse(200, {}, `${config.label} deleted successfully`));
  } catch (error) {
    next(error);
  }
};

export const getCatalogMasters = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const [categories, brands, units] = await Promise.all([
      Category.find({ businessId }).sort({ name: 1 }),
      Brand.find({ businessId }).sort({ name: 1 }),
      Unit.find({ businessId }).sort({ name: 1 })
    ]);

    res.status(200).json(
      new ApiResponse(200, { categories, brands, units }, 'Catalog masters retrieved')
    );
  } catch (error) {
    next(error);
  }
};

export const getCategories = listMaster('category');
export const createCategory = createMaster('category');
export const updateCategory = updateMaster('category');
export const deleteCategory = deleteMaster('category');

export const getBrands = listMaster('brand');
export const createBrand = createMaster('brand');
export const updateBrand = updateMaster('brand');
export const deleteBrand = deleteMaster('brand');

export const getUnits = listMaster('unit');
export const createUnit = createMaster('unit');
export const updateUnit = updateMaster('unit');
export const deleteUnit = deleteMaster('unit');
