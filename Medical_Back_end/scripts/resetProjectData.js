import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import User from '../models/User.js';

dotenv.config();

const getArgument = (name) => {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  return argument ? argument.slice(prefix.length) : undefined;
};

const getMainDatabaseName = (mongoUri) => {
  try {
    const parsedUri = new URL(mongoUri);
    return parsedUri.pathname.replace(/^\//, '').split('?')[0];
  } catch {
    throw new Error('MONGO_URI is invalid');
  }
};

const confirmation = getArgument('confirm');
const email = (getArgument('email') || process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
const password = getArgument('password') || process.env.SUPER_ADMIN_PASSWORD;
const mobile = (getArgument('mobile') || process.env.SUPER_ADMIN_MOBILE || '0000000000').trim();

if (confirmation !== 'RESET_ALL_DATA') {
  throw new Error('Add --confirm=RESET_ALL_DATA to reset project data.');
}
if (!process.env.MONGO_URI) {
  throw new Error('MONGO_URI is not configured.');
}
if (!email || !password) {
  throw new Error('Provide --email and --password, or set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD.');
}
if (password.length < 6) {
  throw new Error('Super-admin password must be at least 6 characters.');
}

const mainDatabaseName = getMainDatabaseName(process.env.MONGO_URI);
if (!mainDatabaseName) {
  throw new Error('MONGO_URI must include a database name.');
}

const resetProjectData = async () => {
  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 10000,
  });

  try {
    const mainDatabase = mongoose.connection.db;
    const businessDocuments = await mainDatabase.collection('businesses')
      .find({}, { projection: { databaseName: 1 } })
      .toArray();

    const tenantDatabaseNames = [
      ...new Set(
        businessDocuments
          .map((business) => business.databaseName)
          .filter((databaseName) =>
            databaseName &&
            /^[a-z0-9_]+$/.test(databaseName) &&
            databaseName !== mainDatabaseName
          )
      ),
    ];

    for (const tenantDatabaseName of tenantDatabaseNames) {
      await mongoose.connection.client.db(tenantDatabaseName).dropDatabase();
    }

    await mainDatabase.dropDatabase();

    const uploadDirectory = fileURLToPath(new URL('../public/uploads', import.meta.url));
    await rm(uploadDirectory, { recursive: true, force: true });
    await mkdir(uploadDirectory, { recursive: true });

    await User.create({
      name: 'Super Admin',
      email,
      mobile,
      password,
      role: 'superAdmin',
      status: 'active',
      sessionVersion: 0,
    });

    console.log(`Reset complete. Main database: ${mainDatabaseName}`);
    console.log(`Dropped tenant databases: ${tenantDatabaseNames.length}`);
    console.log('Cleared uploaded files');
    console.log(`Super-admin created: ${email}`);
  } finally {
    await mongoose.disconnect();
  }
};

resetProjectData().catch((error) => {
  console.error('Project reset failed:', error.message);
  process.exitCode = 1;
});
