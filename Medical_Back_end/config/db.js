import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const getDefaultDatabaseName = () => {
  const mongoUri = process.env.MONGO_URI;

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

const ensureSaleInvoiceIndex = async () => {
  try {
    const saleCollection = mongoose.connection.db.collection('sales');

    try {
      await saleCollection.dropIndex('invoiceNumber_1');
    } catch (error) {
      // Ignore if the legacy global invoice index does not exist
    }

    await saleCollection.createIndex(
      { businessId: 1, invoiceNumber: 1 },
      { unique: true, name: 'businessId_1_invoiceNumber_1' }
    );
  } catch (error) {
    console.warn('Sale invoice index migration skipped:', error.message);
  }
};

const synchronizeInvoiceSequences = async () => {
  try {
    const saleCollection = mongoose.connection.db.collection('sales');
    const sequenceCollection = mongoose.connection.db.collection('sequences');
    const latestByBusiness = new Map();

    const cursor = saleCollection.find(
      { invoiceNumber: { $type: 'string' } },
      { projection: { businessId: 1, invoiceNumber: 1 } }
    );

    for await (const sale of cursor) {
      const match = sale.invoiceNumber.match(/(\d+)$/);
      if (!match) continue;

      const invoiceValue = Number(match[1]);
      const currentValue = latestByBusiness.get(sale.businessId.toString()) || 0;
      if (invoiceValue > currentValue) {
        latestByBusiness.set(sale.businessId.toString(), invoiceValue);
      }
    }

    for (const [businessId, currentValue] of latestByBusiness) {
      await sequenceCollection.updateOne(
        {
          businessId: new mongoose.Types.ObjectId(businessId),
          sequenceName: 'invoice'
        },
        {
          $max: { currentValue },
          $setOnInsert: { businessId: new mongoose.Types.ObjectId(businessId), sequenceName: 'invoice' }
        },
        { upsert: true }
      );
    }
  } catch (error) {
    console.warn('Invoice sequence synchronization skipped:', error.message);
  }
};

const ConnectDb = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI is not configured');
    }
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not configured');
    }

    const mongoUri = process.env.MONGO_URI;

    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });

    await ensureSupplierCodeIndex();
    await ensureSaleInvoiceIndex();
    await synchronizeInvoiceSequences();
    console.log('MongoDB Atlas connected successfully');
  } catch (error) {
    console.error('MongoDB Atlas connection failed:', error.message);
    throw error;
  }
};

export default ConnectDb;