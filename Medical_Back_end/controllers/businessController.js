import mongoose from 'mongoose';
import Business from '../models/Business.js';
import User from '../models/User.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { ensureBusinessTenantDatabase, ensureTenantDatabase } from '../config/db.js';
import { generateToken } from './authController.js';

export const listBusinesses = async (req, res, next) => {
  try {
    if (req.user.role !== 'superAdmin') {
      throw new ApiError(403, 'Only super administrators can list all businesses');
    }

    const businesses = await Business.find({})
      .select('_id businessName medicalName ownerName email mobile databaseName')
      .sort({ businessName: 1 });

    res.status(200).json(new ApiResponse(200, { businesses }, 'Businesses retrieved successfully'));
  } catch (error) {
    next(error);
  }
};

export const selectBusiness = async (req, res, next) => {
  try {
    if (req.user.role !== 'superAdmin') {
      throw new ApiError(403, 'Only super administrators can switch businesses');
    }

    const { businessId } = req.body;
    if (!businessId || !mongoose.isValidObjectId(businessId)) {
      throw new ApiError(400, 'Business ID is required');
    }

    const business = await Business.findById(businessId);
    if (!business) {
      throw new ApiError(404, 'Business not found');
    }

    const tenantDatabaseName = await ensureBusinessTenantDatabase(business);

    const token = generateToken(req.user, business._id);
    req.user.password = undefined;

    res.status(200).json(new ApiResponse(200, {
      user: req.user,
      token,
      tenantDatabaseName: business.databaseName,
      activeBusinessId: business._id,
      business,
    }, `${business.medicalName || business.businessName} selected`));
  } catch (error) {
    next(error);
  }
};

export const deleteBusiness = async (req, res, next) => {
  try {
    if (req.user.role !== 'superAdmin') {
      throw new ApiError(403, 'Only super administrators can delete businesses');
    }

    const { businessId } = req.params;
    if (!mongoose.isValidObjectId(businessId)) {
      throw new ApiError(400, 'Invalid business ID');
    }

    const business = await Business.findById(businessId);
    if (!business) {
      throw new ApiError(404, 'Business not found');
    }

    const databaseName = business.databaseName;
    if (databaseName && /^[a-z0-9_]+$/.test(databaseName)) {
      await mongoose.connection.client.db(databaseName).dropDatabase();
    }

    await User.deleteMany({ businessId: business._id });
    await Business.deleteOne({ _id: business._id });

    const token = generateToken(req.user, null);
    req.user.password = undefined;

    res.status(200).json(new ApiResponse(200, {
      user: req.user,
      token,
      tenantDatabaseName: '',
      activeBusinessId: null,
      deletedBusinessId: business._id,
    }, `${business.medicalName || business.businessName} deleted successfully`));
  } catch (error) {
    next(error);
  }
};

export const createOrUpdateBusiness = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const requestedBusinessId = req.body.businessId;
    let business;

    if (req.user.role === 'superAdmin' && requestedBusinessId) {
      if (!mongoose.isValidObjectId(requestedBusinessId)) {
        throw new ApiError(400, 'Invalid business ID');
      }
      business = await Business.findById(requestedBusinessId);
      if (!business) {
        throw new ApiError(404, 'Business not found');
      }
    } else if (req.user.role !== 'superAdmin') {
      business = await Business.findOne({ ownerId: userId });
    }

    const businessData = { ...req.body };
    const ownerPassword = businessData.password;
    delete businessData.businessId;
    delete businessData.password;
    businessData.ownerId = business ? business.ownerId : userId;

    if (!businessData.medicalName || !businessData.medicalName.trim()) {
      throw new ApiError(400, 'Medical name is required');
    }

    let owner;
    if (!business && req.user.role === 'superAdmin') {
      if (!ownerPassword) {
        throw new ApiError(400, 'Password is required for the business owner');
      }
      if (ownerPassword.length < 6) {
        throw new ApiError(400, 'Business owner password must be at least 6 characters');
      }

      const existingOwner = await User.findOne({
        $or: [{ email: businessData.email }, { mobile: businessData.mobile }],
      });
      if (existingOwner) {
        throw new ApiError(400, 'A user with this email or mobile already exists');
      }

      owner = await User.create({
        name: businessData.ownerName,
        email: businessData.email,
        mobile: businessData.mobile,
        password: ownerPassword,
        role: 'admin',
        status: 'active',
      });
      businessData.ownerId = owner._id;
    }

    if (business && req.user.role === 'superAdmin') {
      owner = await User.findById(business.ownerId);
      if (!owner) {
        throw new ApiError(404, 'Business owner account not found');
      }

      const existingOwner = await User.findOne({
        _id: { $ne: owner._id },
        $or: [{ email: businessData.email }, { mobile: businessData.mobile }],
      });
      if (existingOwner) {
        throw new ApiError(400, 'A user with this email or mobile already exists');
      }

      if (ownerPassword) {
        if (ownerPassword.length < 6) {
          throw new ApiError(400, 'Business owner password must be at least 6 characters');
        }
        owner.password = ownerPassword;
      }
      owner.name = businessData.ownerName;
      owner.email = businessData.email;
      owner.mobile = businessData.mobile;
      await owner.save();
    }

    // Handle uploaded files
    if (req.files) {
      if (req.files.logo) {
        businessData.logo = `/uploads/${req.files.logo[0].filename}`;
      }
      if (req.files.signature) {
        businessData.signature = `/uploads/${req.files.signature[0].filename}`;
      }
    }

    if (!business) {
      businessData.databaseName = await ensureTenantDatabase(businessData.medicalName);
    } else {
      businessData.databaseName = business.databaseName || (await ensureTenantDatabase(businessData.medicalName));
    }

    if (business) {
      business = await Business.findByIdAndUpdate(business._id, businessData, {
        new: true,
        runValidators: true,
      });

      res.status(200).json(new ApiResponse(200, { business }, 'Business updated successfully'));
    } else {
      business = await Business.create(businessData);
      if (req.user.role !== 'superAdmin' || owner) {
        await User.findByIdAndUpdate(owner?._id || userId, { businessId: business._id });
      }

      res.status(201).json(new ApiResponse(201, { business }, 'Business created successfully'));
    }
  } catch (error) {
    next(error);
  }
};

export const getBusiness = async (req, res, next) => {
  try {
    const business = req.activeBusinessId
      ? await Business.findById(req.activeBusinessId)
      : null;

    if (!business) {
      return res.status(200).json(new ApiResponse(200, { business: null }, 'No business configured yet'));
    }

    res.status(200).json(new ApiResponse(200, { business }, 'Business retrieved successfully'));
  } catch (error) {
    next(error);
  }
};