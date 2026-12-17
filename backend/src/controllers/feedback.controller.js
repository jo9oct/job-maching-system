import asyncHandler from '../utils/asyncHandler.js';
import feedbackService from '../services/feedback.service.js';
import { successResponse } from '../utils/response.js';

const submitFeedback = asyncHandler(async (req, res) => {
  const feedback = await feedbackService.submitFeedback(req.user || null, req.body);
  return successResponse(res, {
    statusCode: 201,
    message: 'Feedback submitted successfully.',
    data: feedback,
  });
});

const listMine = asyncHandler(async (req, res) => {
  const result = await feedbackService.listMine(req.user._id, req.query);
  return successResponse(res, {
    message: 'Your feedback was retrieved successfully.',
    data: result.feedback,
    meta: result.meta,
  });
});

const listAll = asyncHandler(async (req, res) => {
  const result = await feedbackService.listAll(req.query);
  return successResponse(res, {
    message: 'Feedback was retrieved successfully.',
    data: result.feedback,
    meta: result.meta,
  });
});

const updateAsAdmin = asyncHandler(async (req, res) => {
  const feedback = await feedbackService.updateAsAdmin(
    req.params.feedbackId,
    req.body,
    req.user._id,
  );
  return successResponse(res, {
    message: 'Feedback was updated successfully.',
    data: feedback,
  });
});

export default {
  submitFeedback,
  listMine,
  listAll,
  updateAsAdmin,
};
