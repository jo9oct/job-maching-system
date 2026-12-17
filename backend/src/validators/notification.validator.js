import Joi from 'joi';

const objectId = Joi.string()
  .trim()
  .pattern(/^[0-9a-fA-F]{24}$/)
  .messages({
    'string.pattern.base':
      'ID must be a valid MongoDB ObjectId.',
  });

const notificationParamsSchema = Joi.object({
  notificationId: objectId.required(),
}).unknown(false);

const notificationQuerySchema = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .default(1),

  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20),

  unreadOnly: Joi.boolean()
    .default(false),
}).unknown(false);

const createNotificationSchema = Joi.object({
  recipientId: objectId.optional(),
  user: objectId.optional(),
  type: Joi.string()
    .trim()
    .required(),
  title: Joi.string()
    .trim()
    .max(250)
    .required(),
  message: Joi.string()
    .trim()
    .max(2000)
    .required(),
  resourceType: Joi.string()
    .trim()
    .max(100)
    .allow(null, '')
    .optional(),
  resourceId: objectId.allow(null).optional(),
  data: Joi.object().optional(),
  metadata: Joi.object().optional(),
}).unknown(false);

export default {
  notificationParamsSchema,
  notificationQuerySchema,
  createNotificationSchema,
};
