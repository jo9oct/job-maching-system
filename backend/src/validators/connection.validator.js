import Joi from 'joi';

const objectId = Joi.string()
  .trim()
  .pattern(/^[0-9a-fA-F]{24}$/)
  .messages({
    'string.pattern.base': 'ID must be a valid MongoDB ObjectId.',
  });

const connectionParamsSchema = Joi.object({
  connectionId: objectId.required(),
}).unknown(false);

const userParamsSchema = Joi.object({
  userId: objectId.required(),
}).unknown(false);

const sendRequestSchema = Joi.object({
  recipientId: objectId.optional(),
  userId: objectId.optional(),
})
  .or('recipientId', 'userId')
  .unknown(true);

const connectionQuerySchema = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .default(1),

  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20),

  status: Joi.string()
    .valid('pending', 'accepted', 'rejected', 'cancelled', 'blocked')
    .optional(),

  type: Joi.string()
    .valid('sent', 'received', 'all')
    .optional(),
}).unknown(true);

const recommendationQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(20),
}).unknown(false);

export default {
  connectionParamsSchema,
  userParamsSchema,
  sendRequestSchema,
  connectionQuerySchema,
  recommendationQuerySchema,
};
