import asyncHandler from '../utils/asyncHandler.js';
import connectionService from '../services/connection.service.js';
import { successResponse } from '../utils/response.js';

const sendRequest = asyncHandler(async (req, res) => {
  const recipientId =
    req.params.userId ||
    req.body?.recipientId ||
    req.body?.userId;

  const connection = await connectionService.sendRequest({
    requesterId: req.user._id,
    recipientId,
  });

  return successResponse(res, {
    statusCode: 201,
    message: 'Connection request sent successfully.',
    data: { connection },
  });
});

const acceptRequest = asyncHandler(async (req, res) => {
  const connection = await connectionService.acceptRequest({
    connectionId: req.params.connectionId,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Connection request accepted successfully.',
    data: { connection },
  });
});

const rejectRequest = asyncHandler(async (req, res) => {
  const connection = await connectionService.rejectRequest({
    connectionId: req.params.connectionId,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Connection request rejected successfully.',
    data: { connection },
  });
});

const cancelRequest = asyncHandler(async (req, res) => {
  const connection = await connectionService.cancelRequest({
    connectionId: req.params.connectionId,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Connection request cancelled successfully.',
    data: { connection },
  });
});

const removeConnection = asyncHandler(async (req, res) => {
  const connection = await connectionService.removeConnection({
    connectionId: req.params.connectionId,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Connection removed successfully.',
    data: { connection },
  });
});

const getMyConnections = asyncHandler(async (req, res) => {
  const result = await connectionService.getMyConnections({
    userId: req.user._id,
    status: req.query.status,
    type: req.query.type,
    page: req.query.page,
    limit: req.query.limit,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Connections retrieved successfully.',
    data: { connections: result.connections },
    meta: { pagination: result.pagination },
  });
});

const getConnection = asyncHandler(async (req, res) => {
  const connection = await connectionService.getConnection({
    connectionId: req.params.connectionId,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Connection retrieved successfully.',
    data: { connection },
  });
});

const getConnectionStatus = asyncHandler(async (req, res) => {
  const result = await connectionService.getConnectionStatus({
    userId: req.user._id,
    targetUserId: req.params.userId,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Connection status retrieved successfully.',
    data: result,
  });
});

const getRecommendations = asyncHandler(async (req, res) => {
  const result = await connectionService.getRecommendations({
    userId: req.user._id,
    page: req.query.page,
    limit: req.query.limit,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Connection recommendations retrieved successfully.',
    data: { recommendations: result.recommendations },
    meta: { pagination: result.pagination },
  });
});

const dismissRecommendation = asyncHandler(async (req, res) => {
  const result = await connectionService.dismissRecommendation({
    userId: req.user._id,
    targetUserId: req.params.userId,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Recommendation dismissed.',
    data: result,
  });
});

export default {
  sendRequest,
  acceptRequest,
  rejectRequest,
  cancelRequest,
  removeConnection,
  getMyConnections,
  getConnection,
  getConnectionStatus,
  getRecommendations,
  dismissRecommendation,
};
