import mongoose from 'mongoose';
import { createTenantModelProxy, registerTenantModel } from '../config/tenantModels.js';
import './Category.js';
import './Brand.js';
import './Unit.js';

const productSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  
  name: { type: String, required: true, trim: true, index: true },
  sku: { type: String, required: true, trim: true, index: true },
  barcode: { type: String, trim: true, index: true },
  description: { type: String, default: '' },
  image: { type: String, default: '' }, // URL or path
  
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
  subCategoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
  brandId: { type: mongoose.Schema.Types.ObjectId, ref: 'Brand' },
  unitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Unit' },
  
  hsnCode: { type: String, trim: true },
  gstRate: { type: Number, default: 0 },
  
  purchasePrice: { type: Number, required: true, default: 0 },
  sellingPrice: { type: Number, required: true, default: 0 },
  wholesalePrice: { type: Number, default: 0 },
  mrp: { type: Number, default: 0 },
  
  openingStock: { type: Number, default: 0 },
  currentStock: { type: Number, default: 0 }, // Synced via movements
  locationStockVersion: { type: Number, default: 0 },
  minimumStock: { type: Number, default: 0 },
  maximumStock: { type: Number, default: 0 },
  godownId: { type: mongoose.Schema.Types.ObjectId, ref: 'Godown' },
  
  batchNumber: [{ type: String }],
  manufacturingDate: { type: Date },
  expiryDate: { type: Date },
  serialNumber: [{ type: String }],
  imei: [{ type: String }],
}, { timestamps: true });

productSchema.index({ businessId: 1, sku: 1 }, { unique: true });

const Product = mongoose.model('Product', productSchema);
registerTenantModel('Product', Product.schema);
export default createTenantModelProxy('Product', Product);