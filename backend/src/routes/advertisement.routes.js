import express from 'express';

import {
  createAdvertisement,
  checkAdvertisementAvailability,
  startAdvertisementCheckout,
  getAdvertisement,
  listMyAdvertisements,
  updateAdvertisement,
  deleteAdvertisement,
  submitAdvertisement,
  pauseAdvertisement,
  resumeAdvertisement,
  listActiveAdvertisements,
  recordImpression,
  recordClick,
} from '../controllers/advertisement.controller.js';
import advertisementPricingController from '../controllers/advertisementPricing.controller.js';

import authMiddleware from '../middleware/auth.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';
import {
  createAdvertisementSchema,
  updateAdvertisementSchema,
  idParamsSchema,
  listAdvertisementsQuerySchema,
  activeAdvertisementsQuerySchema,
  trackingSchema,
  checkoutSchema,
  availabilityQuerySchema,
} from '../validators/advertisement.validator.js';

const router = express.Router();

/**
 * Public advertisement endpoints (for visitors / impression tracking)
 */
router.get(
  '/pricing',
  advertisementPricingController.getPublicPricing,
);

router.get(
  '/active',
  validationMiddleware(activeAdvertisementsQuerySchema, 'query'),
  listActiveAdvertisements,
);

router.post(
  '/:id/impression',
  validationMiddleware(idParamsSchema, 'params'),
  validationMiddleware(trackingSchema, 'body'),
  recordImpression,
);

router.post(
  '/:id/click',
  validationMiddleware(idParamsSchema, 'params'),
  validationMiddleware(trackingSchema, 'body'),
  recordClick,
);

/**
 * Authenticated advertiser endpoints
 */
router.use(authMiddleware);

router.get(
  '/availability',
  validationMiddleware(availabilityQuerySchema, 'query'),
  checkAdvertisementAvailability,
);

router.post(
  '/',
  validationMiddleware(createAdvertisementSchema, 'body'),
  createAdvertisement,
);

router.post(
  '/:id/checkout',
  validationMiddleware(idParamsSchema, 'params'),
  validationMiddleware(checkoutSchema, 'body'),
  startAdvertisementCheckout,
);

router.get(
  '/',
  validationMiddleware(listAdvertisementsQuerySchema, 'query'),
  listMyAdvertisements,
);

router.get(
  '/:id',
  validationMiddleware(idParamsSchema, 'params'),
  getAdvertisement,
);

router.patch(
  '/:id',
  validationMiddleware(idParamsSchema, 'params'),
  validationMiddleware(updateAdvertisementSchema, 'body'),
  updateAdvertisement,
);

router.put(
  '/:id',
  validationMiddleware(idParamsSchema, 'params'),
  validationMiddleware(updateAdvertisementSchema, 'body'),
  updateAdvertisement,
);

router.delete(
  '/:id',
  validationMiddleware(idParamsSchema, 'params'),
  deleteAdvertisement,
);

router.post(
  '/:id/submit',
  validationMiddleware(idParamsSchema, 'params'),
  submitAdvertisement,
);

router.post(
  '/:id/pause',
  validationMiddleware(idParamsSchema, 'params'),
  pauseAdvertisement,
);

router.post(
  '/:id/resume',
  validationMiddleware(idParamsSchema, 'params'),
  resumeAdvertisement,
);

export default router;
