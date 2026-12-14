import { AsyncLocalStorage } from 'node:async_hooks';
import mongoose from 'mongoose';

const tenantContext = new AsyncLocalStorage();
const tenantSchemas = new Map();
const tenantConnections = new Map();

const validateDatabaseName = (databaseName) => {
  if (!databaseName || !/^[a-z0-9_]+$/.test(databaseName)) {
    throw new Error('Invalid tenant database name');
  }
};

export const registerTenantModel = (modelName, schema) => {
  tenantSchemas.set(modelName, schema);
};

export const runWithTenantDatabase = (databaseName, callback) => {
  validateDatabaseName(databaseName);
  return tenantContext.run(databaseName, callback);
};

export const getTenantConnection = (databaseName) => {
  validateDatabaseName(databaseName);

  if (!tenantConnections.has(databaseName)) {
    const connection = mongoose.connection.useDb(databaseName, { useCache: true });
    tenantConnections.set(databaseName, connection);
  }

  const connection = tenantConnections.get(databaseName);

  for (const [modelName, schema] of tenantSchemas) {
    if (!connection.models[modelName]) {
      connection.model(modelName, schema);
    }
  }

  return connection;
};

const resolveTenantModel = (modelName, defaultModel) => {
  const databaseName = tenantContext.getStore();
  if (!databaseName) return defaultModel;

  const connection = getTenantConnection(databaseName);
  return connection.models[modelName] || connection.model(modelName, tenantSchemas.get(modelName));
};

export const createTenantModelProxy = (modelName, defaultModel) =>
  new Proxy(defaultModel, {
    get(_target, property) {
      const model = resolveTenantModel(modelName, defaultModel);
      const value = model[property];
      return typeof value === 'function' ? value.bind(model) : value;
    },
    construct(_target, args) {
      const model = resolveTenantModel(modelName, defaultModel);
      return Reflect.construct(model, args);
    },
  });
