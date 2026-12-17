import asyncHandler from '../utils/asyncHandler.js';
import platformAdvertisementService from '../services/platformAdvertisement.service.js';
import { successResponse } from '../utils/response.js';

export const listPlatformAdvertisements = asyncHandler(async (req, res) => {
  const result = await platformAdvertisementService.list(req.query);
  return successResponse(res, {
    statusCode: 200,
    message: 'Platform advertisements retrieved.',
    data: result.items,
    meta: { total: result.total },
  });
});

export const createPlatformAdvertisement = asyncHandler(async (req, res) =>
  successResponse(res, {
    statusCode: 201,
    message: 'Platform advertisement created.',
    data: await platformAdvertisementService.create(req.body),
  }));

export const updatePlatformAdvertisement = asyncHandler(async (req, res) =>
  successResponse(res, {
    statusCode: 200,
    message: 'Platform advertisement updated.',
    data: await platformAdvertisementService.update(req.params.id, req.body),
  }));

export const deletePlatformAdvertisement = asyncHandler(async (req, res) =>
  successResponse(res, {
    statusCode: 200,
    message: 'Platform advertisement deleted.',
    data: await platformAdvertisementService.remove(req.params.id),
  }));

export default {
  listPlatformAdvertisements,
  createPlatformAdvertisement,
  updatePlatformAdvertisement,
  deletePlatformAdvertisement,
};
