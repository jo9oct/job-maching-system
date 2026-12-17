import express from 'express';

import paymentController from '../controllers/payment.controller.js';

import authMiddleware from '../middleware/auth.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';
import chapaWebhookMiddleware from '../middleware/chapaWebhook.middleware.js';

import paymentValidator from '../validators/payment.validator.js';

const router = express.Router();

/*
 * Chapa webhook must remain publicly reachable.
 * Authentication is handled by webhook signature verification.
 */
router.post(
  '/webhook',
  chapaWebhookMiddleware,
  paymentController.webhook,
);

router.use(authMiddleware);

router.post(
  '/initialize',
  validationMiddleware(
    paymentValidator.initializePaymentSchema,
    'body',
  ),
  paymentController.initializePayment,
);

router.get(
  '/',
  validationMiddleware(
    paymentValidator.paymentQuerySchema,
    'query',
  ),
  paymentController.getMyPayments,
);

router.get(
  '/verify',
  paymentController.verifyPayment,
);

router.get(
  '/verify/:txRef',
  validationMiddleware(
    paymentValidator.txRefParamsSchema,
    'params',
  ),
  paymentController.verifyPayment,
);

router.get(
  '/:paymentId',
  validationMiddleware(
    paymentValidator.paymentParamsSchema,
    'params',
  ),
  paymentController.getPayment,
);

export default router;
