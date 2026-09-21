import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const ensureSupplierCodeIndex = async () => {
  try {
    const supplierCollection = mongoose.connection.db.collection('suppliers');

    await supplierCollection.updateMany(
      { supplierCode: { $in: [null, ''] } },
      { $unset: { supplierCode: '' } }
    );

    try {
      await supplierCollection.dropIndex('supplierCode_1');
    } catch (error) {
      // Ignore if the legacy index does not exist
    }

    await supplierCollection.createIndex(
      { supplierCode: 1 },
      { unique: true, sparse: true, name: 'supplierCode_1' }
    );
  } catch (error) {
    console.warn('Supplier code index migration skipped:', error.message);
  }
};

const ConnectDb = async () => {
  try {
    const mongoUri =
      process.env.MONGO_URI ||
      'mongodb+srv://premsavale112:prem@cluster0.5vvteao.mongodb.net/medical?appName=Cluster0';

    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });

    await ensureSupplierCodeIndex();
    console.log('MongoDB Atlas connected successfully');
  } catch (error) {
    console.error('MongoDB Atlas connection failed:', error.message);
  }
};

export default ConnectDb;