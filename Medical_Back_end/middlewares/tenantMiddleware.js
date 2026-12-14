import { ApiError } from '../utils/apiError.js';
import { runWithTenantDatabase } from '../config/tenantModels.js';

export const requireTenant = (req, res, next) => {
  if (!req.tenantDatabaseName) {
    next(new ApiError(400, 'User is not linked to a tenant database'));
    return;
  }

  try {
    runWithTenantDatabase(req.tenantDatabaseName, next);
  } catch (error) {
    next(new ApiError(400, error.message));
  }
};

export const requirePublicTenant = (req, res, next) => {
  const databaseName = req.query.tenant;
  if (!databaseName) {
    next(new ApiError(400, 'Tenant database is required'));
    return;
  }

  try {
    runWithTenantDatabase(databaseName, next);
  } catch (error) {
    next(new ApiError(400, error.message));
  }
};
