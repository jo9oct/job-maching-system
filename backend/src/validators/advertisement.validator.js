import Joi from 'joi';

const objectId = Joi.string()
  .trim()
  .pattern(/^[a-fA-F0-9]{24}$/)
  .messages({
    'string.pattern.base': 'Invalid ID format.',
  });

const placements = ['feed', 'jobs', 'sidebar'];
const legacyPlacements = ['homepage', 'profile', 'search', 'network', 'applications', 'notifications'];

const createAdvertisementSchema = Joi.object({
  title: Joi.string().trim().min(3).max(150).required(),

  description: Joi.string().trim().min(10).max(2000).required(),

  image: Joi.string().trim().uri().max(2000).allow(null, '').optional(),

  media: Joi.string().trim().uri().max(2000).allow(null, '').optional(),

  mediaUrl: Joi.string().trim().uri().max(2000).allow(null, '').optional(),

  targetUrl: Joi.string().trim().uri().max(2000).required(),

  placement: Joi.string()
    .valid(...placements)
    .default('feed'),

  packageDays: Joi.number().integer().valid(7, 15, 30).required(),

  startDate: Joi.date().iso().required(),

  metadata: Joi.object().unknown(true).default({}),
}).messages({ 'any.required': '{#label} is required.' });

const updateAdvertisementSchema = Joi.object({
  title: Joi.string().trim().min(3).max(150),

  description: Joi.string().trim().min(10).max(2000),

  image: Joi.string().trim().uri().max(2000).allow(null, ''),

  media: Joi.string().trim().uri().max(2000).allow(null, ''),

  mediaUrl: Joi.string().trim().uri().max(2000).allow(null, ''),

  targetUrl: Joi.string().trim().uri().max(2000),

  placement: Joi.string().valid(...placements),

  metadata: Joi.object().unknown(true),
}).min(1);

const idParamsSchema = Joi.object({
  id: objectId.optional(),
  advertisementId: objectId.optional(),
})
  .or('id', 'advertisementId')
  .unknown(false);

const listAdvertisementsQuerySchema = Joi.object({
  status: Joi.string().valid(
    'draft',
    'pending_payment',
    'payment_failed',
    'pending_approval',
    'scheduled',
    'active',
    'paused',
    'completed',
    'expired',
    'rejected',
    'cancelled',
  ),

  placement: Joi.string().valid(...placements, ...legacyPlacements),

  page: Joi.number().integer().min(1).default(1),

  limit: Joi.number().integer().min(1).max(100).default(20),

  sortBy: Joi.string()
    .valid('createdAt', 'updatedAt', 'startDate', 'endDate', 'startsAt', 'endsAt', 'budget')
    .default('createdAt'),

  sortOrder: Joi.string().valid('asc', 'desc').default('desc'),
});

const activeAdvertisementsQuerySchema = Joi.object({
  placement: Joi.string().valid(...placements).optional(),

  page: Joi.number().integer().min(1).default(1),

  limit: Joi.number().integer().min(1).max(100).default(20),
});

const trackingSchema = Joi.object({
  visitorId: Joi.string().trim().min(8).max(128).required(),
}).unknown(false);

const checkoutSchema = Joi.object({
  phoneNumber: Joi.string().trim().pattern(/^0[79]\d{8}$/).allow('').optional(),
}).unknown(false);

const availabilityQuerySchema = Joi.object({
  placement: Joi.string().valid(...placements).required(),
  startDate: Joi.date().iso().required(),
  packageDays: Joi.number().integer().valid(7, 15, 30).required(),
}).unknown(false);

const advertisementScheduleSchema = Joi.object({
  startDate: Joi.date().iso().required(),
}).unknown(false);

const advertisementScheduleQuerySchema = Joi.object({
  startDate: Joi.date().iso().required(),
  endDate: Joi.date().iso().required(),
}).custom((value, helpers) => (
  new Date(value.endDate) > new Date(value.startDate)
    ? value
    : helpers.error('any.invalid')
)).messages({ 'any.invalid': 'Schedule end date must be later than start date.' }).unknown(false);

const approveAdvertisementSchema = idParamsSchema;

const rejectAdvertisementSchema = idParamsSchema;

export {
  createAdvertisementSchema,
  updateAdvertisementSchema,
  idParamsSchema,
  listAdvertisementsQuerySchema,
  activeAdvertisementsQuerySchema,
  trackingSchema,
  checkoutSchema,
  availabilityQuerySchema,
  advertisementScheduleSchema,
  advertisementScheduleQuerySchema,
  approveAdvertisementSchema,
  rejectAdvertisementSchema,
};

export default {
  createAdvertisementSchema,
  updateAdvertisementSchema,
  idParamsSchema,
  listAdvertisementsQuerySchema,
  activeAdvertisementsQuerySchema,
  trackingSchema,
  checkoutSchema,
  availabilityQuerySchema,
  advertisementScheduleSchema,
  advertisementScheduleQuerySchema,
  approveAdvertisementSchema,
  rejectAdvertisementSchema,
};
