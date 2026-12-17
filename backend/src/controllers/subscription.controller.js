import asyncHandler from '../utils/asyncHandler.js';
import subscriptionService from '../services/subscription.service.js';
import { successResponse } from '../utils/response.js';

export const getPlans = asyncHandler(async (req, res) => {
  const plans = await subscriptionService.getAvailablePlans();

  return successResponse(res, {
    statusCode: 200,
    message: 'Available subscription plans retrieved successfully.',
    data: { plans },
  });
});

export const createSubscription = asyncHandler(async (req, res) => {
  const subscription = await subscriptionService.createSubscription({
    user: req.user,
    plan: req.body.plan,
    billingCycle: req.body.billingCycle,
    phoneNumber: req.body.phoneNumber || req.body.phone_number,
    email: req.body.email,
  });

  return successResponse(res, {
    statusCode: 201,
    message: 'Subscription payment initialized successfully.',
    data: subscription,
  });
});

export const verifySubscription = asyncHandler(async (req, res) => {
  const txRef =
    req.body?.txRef ||
    req.body?.tx_ref ||
    req.body?.trx_ref;

  const result = await subscriptionService.verifyAndActivate({
    txRef,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Subscription payment processed successfully.',
    data: result,
  });
});

export const getMySubscription = asyncHandler(async (req, res) => {
  const subscription = await subscriptionService.getMySubscription({
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Current subscription retrieved successfully.',
    data: subscription,
  });
});

export const getSubscriptionAccess = asyncHandler(async (req, res) => {
  const access = await subscriptionService.getAccess({
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Subscription feature access retrieved successfully.',
    data: access,
  });
});

export const getMySubscriptions = asyncHandler(async (req, res) => {
  const result = await subscriptionService.getMySubscriptions({
    userId: req.user._id,
    page: req.query.page,
    limit: req.query.limit,
    status: req.query.status,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Subscription history retrieved successfully.',
    data: result.subscriptions,
    meta: result.pagination,
  });
});

export const getSubscription = asyncHandler(async (req, res) => {
  const subscription = await subscriptionService.getSubscription({
    subscriptionId: req.params.subscriptionId,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Subscription retrieved successfully.',
    data: subscription,
  });
});

export const cancelSubscription = asyncHandler(async (req, res) => {
  const subscription = await subscriptionService.cancelSubscription({
    subscriptionId: req.params.subscriptionId,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Subscription cancelled successfully.',
    data: subscription,
  });
});

export default {
  getPlans,
  createSubscription,
  verifySubscription,
  getMySubscription,
  getSubscriptionAccess,
  getMySubscriptions,
  getSubscription,
  cancelSubscription,
};
