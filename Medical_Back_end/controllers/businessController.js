import Business from '../models/Business.js';
import User from '../models/User.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { ensureTenantDatabase } from '../config/db.js';

export const createOrUpdateBusiness = async (req, res, next) => {
  try {
    const userId = req.user._id;
    let business = await Business.findOne({ ownerId: userId });

    const businessData = { ...req.body };
    businessData.ownerId = userId;

    if (!businessData.medicalName || !businessData.medicalName.trim()) {
      throw new ApiError(400, 'Medical name is required');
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
      await User.findByIdAndUpdate(userId, { businessId: business._id });

      res.status(201).json(new ApiResponse(201, { business }, 'Business created successfully'));
    }
  } catch (error) {
    next(error);
  }
};

export const getBusiness = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const business = await Business.findOne({ ownerId: userId });

    if (!business) {
      return res.status(200).json(new ApiResponse(200, { business: null }, 'No business configured yet'));
    }

    res.status(200).json(new ApiResponse(200, { business }, 'Business retrieved successfully'));
  } catch (error) {
    next(error);
  }
};
