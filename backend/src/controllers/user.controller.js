import userService from '../services/user.service.js';

import {
  successResponse,
} from '../utils/response.js';

const getMyProfile = async (req, res) => {
  const profile = await userService.getMyProfile(req.user._id);

  return successResponse(res, {
    statusCode: 200,
    message: 'Profile retrieved successfully.',
    data: profile,
  });
};

const getMyProfileViews = async (req, res) => {
  const result = await userService.getMyProfileViews(req.user._id);

  return successResponse(res, {
    statusCode: 200,
    message: 'Profile view count retrieved successfully.',
    data: result,
  });
};

const updateUser = async (req, res) => {
  const user = await userService.updateUser(req.user._id, req.body);

  return successResponse(res, {
    statusCode: 200,
    message: 'User updated successfully.',
    data: { user },
  });
};

const updateJobSeekerProfile = async (req, res) => {
  const profile = await userService.updateJobSeekerProfile(
    req.user._id,
    req.body,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Job seeker profile updated successfully.',
    data: { profile },
  });
};

const updateEmployerProfile = async (req, res) => {
  const profile = await userService.updateEmployerProfile(
    req.user._id,
    req.body,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Employer profile updated successfully.',
    data: { profile },
  });
};

const getPublicProfile = async (req, res) => {
  const profile = await userService.getPublicProfile(
    req.params.userId,
    req.user._id,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Profile retrieved successfully.',
    data: { profile },
  });
};

const deleteMyProfile = async (req, res) => {
  const result = await userService.deleteMyProfile(req.user._id);

  return successResponse(res, {
    statusCode: 200,
    message: result?.message || 'Profile deleted successfully.',
    data: null,
  });
};

export default {
  getMyProfile,
  getMyProfileViews,
  updateUser,
  updateJobSeekerProfile,
  updateEmployerProfile,
  getPublicProfile,
  deleteMyProfile,
};