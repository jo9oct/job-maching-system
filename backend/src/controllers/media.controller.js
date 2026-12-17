import asyncHandler from '../utils/asyncHandler.js';
import mediaService from '../services/media.service.js';
import {
  successResponse,
} from '../utils/response.js';

const uploadMedia = asyncHandler(
  async (req, res) => {
    const media =
      await mediaService.uploadMedia({
        userId: req.user._id,
        file: req.file,
      });

    return successResponse(res, {
      statusCode: 201,
      message: 'Media uploaded successfully.',
      data: media,
    });
  },
);

const getMedia = asyncHandler(
  async (req, res) => {
    const media =
      await mediaService.getMedia({
        mediaId: req.params.mediaId,
        userId: req.user._id,
      });

    return successResponse(res, {
      statusCode: 200,
      message: 'Media retrieved successfully.',
      data: media,
    });
  },
);

const getMyMedia = asyncHandler(
  async (req, res) => {
    const result =
      await mediaService.getMyMedia({
        userId: req.user._id,
        page: req.query.page,
        limit: req.query.limit,
        type: req.query.type,
      });

    return successResponse(res, {
      statusCode: 200,
      message: 'Media retrieved successfully.',
      data: result.media,
      meta: result.meta,
    });
  },
);

const updateMedia = asyncHandler(
  async (req, res) => {
    const media = await mediaService.updateMedia({
      mediaId: req.params.mediaId,
      userId: req.user._id,
      originalName: req.body.originalName,
    });

    return successResponse(res, {
      statusCode: 200,
      message: 'Media updated successfully.',
      data: media,
    });
  },
);

const replaceMedia = asyncHandler(
  async (req, res) => {
    const media = await mediaService.replaceMedia({
      mediaId: req.params.mediaId,
      userId: req.user._id,
      file: req.file,
      originalName: req.body.originalName,
    });

    return successResponse(res, {
      statusCode: 200,
      message: 'Media file replaced successfully.',
      data: media,
    });
  },
);

const deleteMedia = asyncHandler(
  async (req, res) => {
    await mediaService.deleteMedia({
      mediaId: req.params.mediaId,
      userId: req.user._id,
    });

    return successResponse(res, {
      statusCode: 200,
      message: 'Media deleted successfully.',
      data: null,
    });
  },
);

export default {
  uploadMedia,
  getMedia,
  getMyMedia,
  updateMedia,
  replaceMedia,
  deleteMedia,
};
