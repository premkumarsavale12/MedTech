import mongoose from 'mongoose';

const businessSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    businessName: { type: String, required: true, trim: true },
    medicalName: { type: String, trim: true, default: '' },
    databaseName: { type: String, trim: true, default: '' },
    ownerName: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    address: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
    country: { type: String, default: 'India' },

    // Tax & Legal
    gstin: { type: String, trim: true, default: '' },
    pan: { type: String, trim: true, default: '' },
    businessType: {
      type: String,
      enum: [
        'Retail', 'Wholesale', 'Distributor', 'Manufacturer', 'Service',
        'Pharmacy', 'Electronics', 'Clothing', 'Grocery', 'Restaurant',
        'Hardware', 'Mobile Shop'
      ],
      required: true,
    },
    financialYear: { type: String, default: 'April-March' },
    currency: { type: String, default: 'INR' },

    // Invoice settings
    invoicePrefix: { type: String, default: 'INV-' },
    invoiceStartNumber: { type: Number, default: 1 },
    termsAndConditions: { type: String, default: '' },

    // Media (Storing local paths or URLs)
    logo: { type: String, default: '' },
    signature: { type: String, default: '' },
  },
  {
    timestamps: true,
  }
);

const Business = mongoose.model('Business', businessSchema);
export default Business;