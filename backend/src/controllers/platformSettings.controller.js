import asyncHandler from '../utils/asyncHandler.js';
import platformSettingsService from '../services/platformSettings.service.js';
import { successResponse } from '../utils/response.js';

const getPublicPlatformSettings = asyncHandler(async (req, res) => {
  const settings = await platformSettingsService.getPublicSettings();
  return successResponse(res, {
    statusCode: 200,
    message: 'Public platform settings retrieved successfully.',
    data: settings,
  });
});

export default {
  getPublicPlatformSettings,
};
