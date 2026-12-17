import asyncHandler from '../utils/asyncHandler.js';
import advertisementPricingService from '../services/advertisementPricing.service.js';
import { successResponse } from '../utils/response.js';

export const getPublicPricing = asyncHandler(async (_req, res) =>
  successResponse(res, {
    statusCode: 200,
    message: 'Advertisement package prices retrieved.',
    data: await advertisementPricingService.getPricing(),
  }));

export const getAdminPricing = getPublicPricing;

export const saveAdminPricing = asyncHandler(async (req, res) =>
  successResponse(res, {
    statusCode: 200,
    message: 'Advertisement prices and placement capacities saved.',
    data: await advertisementPricingService.savePricing(
      req.body.prices,
      req.user._id,
      req.body.capacities,
      req.body.proDiscountPercent,
    ),
  }));

export default { getPublicPricing, getAdminPricing, saveAdminPricing };
