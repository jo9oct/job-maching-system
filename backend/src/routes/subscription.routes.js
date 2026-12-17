import express from 'express';

import subscriptionController from '../controllers/subscription.controller.js';

import authMiddleware from '../middleware/auth.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';

import subscriptionValidator from '../validators/subscription.validator.js';

const router = express.Router();

// Plan prices and limits are public; subscription actions remain authenticated.
router.get(
  '/plans',
  subscriptionController.getPlans,
);

router.use(authMiddleware);

// 2. Current active/latest subscription for current user
router.get(
  '/current',
  subscriptionController.getMySubscription,
);

router.get(
  '/access',
  subscriptionController.getSubscriptionAccess,
);

// 3. Subscription history (paginated)
router.get(
  '/history',
  validationMiddleware(
    subscriptionValidator.subscriptionQuerySchema,
    'query',
  ),
  subscriptionController.getMySubscriptions,
);

// 4. Initialize subscription creation and get Chapa checkout URL
router.post(
  '/',
  validationMiddleware(
    subscriptionValidator.createSubscriptionSchema,
    'body',
  ),
  subscriptionController.createSubscription,
);

// 5. Verify subscription payment and activate (POST only)
router.post(
  '/verify',
  validationMiddleware(
    subscriptionValidator.verifySubscriptionSchema,
    'body',
  ),
  subscriptionController.verifySubscription,
);

// 6. Get a specific subscription by ID
router.get(
  '/:subscriptionId',
  validationMiddleware(
    subscriptionValidator.subscriptionParamsSchema,
    'params',
  ),
  subscriptionController.getSubscription,
);

// 7. Cancel an active/pending subscription (supports PATCH and POST)
router.patch(
  '/:subscriptionId/cancel',
  validationMiddleware(
    subscriptionValidator.subscriptionParamsSchema,
    'params',
  ),
  subscriptionController.cancelSubscription,
);

router.post(
  '/:subscriptionId/cancel',
  validationMiddleware(
    subscriptionValidator.subscriptionParamsSchema,
    'params',
  ),
  subscriptionController.cancelSubscription,
);

export default router;
