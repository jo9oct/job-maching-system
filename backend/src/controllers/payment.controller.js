import asyncHandler from '../utils/asyncHandler.js';
import paymentService from '../services/payment.service.js';
import subscriptionService from '../services/subscription.service.js';
import { successResponse } from '../utils/response.js';

export const initializePayment = asyncHandler(async (req, res) => {
  const payment = await paymentService.initializePayment({
    user: req.user,
    amount: req.body.amount,
    currency: req.body.currency,
    email: req.body.email,
    firstName: req.body.firstName || req.body.first_name,
    lastName: req.body.lastName || req.body.last_name,
    phoneNumber: req.body.phoneNumber || req.body.phone_number,
    description: req.body.description,
    paymentType: req.body.paymentType,
    subscriptionId: req.body.subscriptionId,
    metadata: req.body.metadata,
  });

  return successResponse(res, {
    statusCode: 201,
    message: 'Payment initialized successfully.',
    data: payment,
  });
});

export const verifyPayment = asyncHandler(async (req, res) => {
  const txRef = req.params.txRef || req.query.txRef;

  const payment = await paymentService.verifyPayment({
    txRef,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Payment verified successfully.',
    data: payment,
  });
});

export const getPayment = asyncHandler(async (req, res) => {
  const payment = await paymentService.getPayment({
    paymentId: req.params.paymentId,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Payment retrieved successfully.',
    data: payment,
  });
});

export const getMyPayments = asyncHandler(async (req, res) => {
  const result = await paymentService.getMyPayments({
    userId: req.user._id,
    page: req.query.page,
    limit: req.query.limit,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Payments retrieved successfully.',
    data: result.payments,
    meta: result.pagination,
  });
});

export const webhook = asyncHandler(async (req, res) => {
  const payment = await paymentService.processWebhook({
    payload: req.body,
  });
  if (payment?.paymentType === 'subscription' && payment.verificationStatus === 'verified') {
    await subscriptionService.activateFromPayment({ paymentId: payment._id });
  }

  return res.status(200).json({
    success: true,
    message: 'Webhook processed successfully.',
    data: payment,
  });
});

export default {
  initializePayment,
  verifyPayment,
  getPayment,
  getMyPayments,
  webhook,
};
