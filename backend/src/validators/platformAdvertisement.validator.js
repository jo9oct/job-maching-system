import Joi from 'joi';

const objectId = Joi.string().trim().pattern(/^[a-fA-F0-9]{24}$/).required();
const placements = ['feed', 'jobs', 'sidebar'];
const legacyPlacements = ['homepage', 'profile', 'search', 'network', 'applications', 'notifications'];
const placement = Joi.string().valid(...placements);
const existingPlacement = Joi.string().valid(...placements, ...legacyPlacements);
const url = Joi.string().trim().uri({ scheme: ['http', 'https'] }).max(2000);
const capacityConfig = Joi.object({
  type: Joi.string().valid('exclusive', 'shared').required(),
  maxAds: Joi.number().integer().min(1).max(10000).required(),
}).custom((value, helpers) => (
  value.type === 'exclusive' && value.maxAds !== 1
    ? helpers.error('any.invalid')
    : value
)).messages({ 'any.invalid': 'Exclusive placements must have a capacity of one.' });

const createPlatformAdvertisementSchema = Joi.object({
  title: Joi.string().trim().min(3).max(150).required(),
  description: Joi.string().trim().min(10).max(2000).required(),
  imageUrl: url.allow(null, '').optional(),
  targetUrl: url.required(),
  placement: placement.required(),
  status: Joi.string().valid('active', 'paused').default('active'),
  startsAt: Joi.date().iso().required(),
  endsAt: Joi.date().iso().required(),
}).custom((value, helpers) => (
  new Date(value.endsAt) > new Date(value.startsAt)
    ? value
    : helpers.error('any.invalid')
)).messages({ 'any.invalid': 'Advertisement end date must be later than start date.' });

const updatePlatformAdvertisementSchema = Joi.object({
  title: Joi.string().trim().min(3).max(150),
  description: Joi.string().trim().min(10).max(2000),
  imageUrl: url.allow(null, ''),
  targetUrl: url,
  placement: existingPlacement,
  status: Joi.string().valid('active', 'paused'),
  startsAt: Joi.date().iso(),
  endsAt: Joi.date().iso(),
}).min(1);

const platformAdvertisementParamsSchema = Joi.object({ id: objectId }).unknown(false);
const listPlatformAdvertisementsSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(100),
}).unknown(false);

const advertisementPricingSchema = Joi.object({
  prices: Joi.object({
    feed: Joi.object({ 7: Joi.number().positive().max(100000000).required(), 15: Joi.number().positive().max(100000000).required(), 30: Joi.number().positive().max(100000000).required() }).unknown(false).required(),
    jobs: Joi.object({ 7: Joi.number().positive().max(100000000).required(), 15: Joi.number().positive().max(100000000).required(), 30: Joi.number().positive().max(100000000).required() }).unknown(false).required(),
    sidebar: Joi.object({ 7: Joi.number().positive().max(100000000).required(), 15: Joi.number().positive().max(100000000).required(), 30: Joi.number().positive().max(100000000).required() }).unknown(false).required(),
  }).unknown(false).required(),
  capacities: Joi.object({
    feed: capacityConfig.required(),
    jobs: capacityConfig.required(),
    sidebar: capacityConfig.required(),
  }).unknown(false).optional(),
  proDiscountPercent: Joi.number().min(0).max(99.99).optional(),
}).unknown(false);

export {
  objectId,
  createPlatformAdvertisementSchema,
  updatePlatformAdvertisementSchema,
  platformAdvertisementParamsSchema,
  listPlatformAdvertisementsSchema,
  advertisementPricingSchema,
};
