import Joi from 'joi';

const objectId = Joi.string()
  .trim()
  .pattern(/^[0-9a-fA-F]{24}$/)
  .messages({
    'string.pattern.base': 'ID must be a valid MongoDB ObjectId.',
  });

const sendMessageSchema = Joi.object({
  recipientId: objectId.required(),
  content: Joi.string()
    .trim()
    .min(1)
    .max(10000)
    .required(),
  messageType: Joi.string()
    .valid('text', 'image', 'file', 'system')
    .default('text'),
  replyToId: objectId.optional().allow(null),
  attachment: Joi.object({
    url: Joi.string().uri().allow('', null).optional(),
    publicId: Joi.string().allow('', null).optional(),
    name: Joi.string().max(255).allow('', null).optional(),
    mimeType: Joi.string().max(100).allow('', null).optional(),
    size: Joi.number().min(0).allow(null).optional(),
  })
    .optional()
    .allow(null),
}).unknown(true);

const conversationParamsSchema = Joi.object({
  userId: objectId.required(),
}).unknown(false);

const messageParamsSchema = Joi.object({
  messageId: objectId.required(),
}).unknown(false);

const messageQuerySchema = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .default(1),

  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(50),
}).unknown(true);

const inboxQuerySchema = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .default(1),

  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(50),

  unreadOnly: Joi.boolean()
    .default(false),
}).unknown(true);

export default {
  sendMessageSchema,
  conversationParamsSchema,
  messageParamsSchema,
  messageQuerySchema,
  inboxQuerySchema,
};
