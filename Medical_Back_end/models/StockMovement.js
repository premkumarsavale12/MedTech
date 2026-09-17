import mongoose from 'mongoose';

const stockMovementSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  
    type: {
    type: String,
    enum: ['OPENING', 'PURCHASE', 'SALE', 'ADJUSTMENT_ADD', 'ADJUSTMENT_SUBTRACT', 'RETURN', 'PURCHASE_RETURN', 'TRANSFER'],
    required: true
  },
  
  quantity: { type: Number, required: true }, // Can be positive or negative depending on context, usually absolute positive and we rely on 'type'
  previousStock: { type: Number, required: true },
  newStock: { type: Number, required: true },
  
  reference: { type: String }, // e.g. Invoice ID, Order ID
  notes: { type: String },
  
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  
}, { timestamps: true });

export default mongoose.model('StockMovement', stockMovementSchema);
