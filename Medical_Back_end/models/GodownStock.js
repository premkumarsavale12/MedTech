import mongoose from 'mongoose';
import { createTenantModelProxy, registerTenantModel } from '../config/tenantModels.js';

const godownStockSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  godownId: { type: mongoose.Schema.Types.ObjectId, ref: 'Godown', required: true, index: true },
  quantity: { type: Number, required: true, min: 0, default: 0 }
}, { timestamps: true });

godownStockSchema.index({ businessId: 1, productId: 1, godownId: 1 }, { unique: true });

const GodownStock = mongoose.model('GodownStock', godownStockSchema);
registerTenantModel('GodownStock', GodownStock.schema);
export default createTenantModelProxy('GodownStock', GodownStock);
