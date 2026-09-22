import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const getDefaultDatabaseName = () => {
  const mongoUri = process.env.MONGO_URI || 'mongodb+srv://premsavale112:prem@cluster0.5vvteao.mongodb.net/medical?appName=Cluster0';

  try {
    const parsedUri = new URL(mongoUri);
    const dbName = parsedUri.pathname.replace(/^\//, '').split('?')[0];
    return dbName || 'medical';
  } catch (error) {
    return 'medical';
  }
};

export const generateTenantDatabaseName = (medicalName) => {
  const baseName = (medicalName || 'medical')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'medical';

  const suffix = Date.now().toString().slice(-6);
  return `${baseName}_${suffix}`;
};

export const ensureTenantDatabase = async (medicalName) => {
  if (!medicalName || !medicalName.trim()) {
    throw new Error('Medical name is required to create a tenant database');
  }

  const databaseName = generateTenantDatabaseName(medicalName);
  const defaultDbName = getDefaultDatabaseName();
  const currentDbName = mongoose.connection.name || defaultDbName;

  const adminDb = mongoose.connection.db.admin();
  const { databases } = await adminDb.listDatabases();

  if (!databases.some((db) => db.name === databaseName)) {
    mongoose.connection.useDb(databaseName);
    await mongoose.connection.db.collection('tenant_init').insertOne({
      initializedAt: new Date(),
      type: 'tenant-bootstrap',
    });
  }

  mongoose.connection.useDb(currentDbName);
  return databaseName;
};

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