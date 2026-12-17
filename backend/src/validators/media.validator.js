import Joi from 'joi';

const objectId = Joi.string()
  .trim()
  .pattern(/^[0-9a-fA-F]{24}$/)
  .messages({
    'string.pattern.base':
      'ID must be a valid MongoDB ObjectId.',
  });

const mediaParamsSchema = Joi.object({
  mediaId: objectId.required(),
}).unknown(false);

const mediaQuerySchema = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .default(1),

  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20),

  type: Joi.string()
    .valid(
      'image',
      'video',
      'raw',
      'document',
    )
    .optional(),
}).unknown(false);

const updateMediaSchema = Joi.object({
  originalName: Joi.string()
    .trim()
    .min(1)
    .max(255)
    .required(),
}).unknown(false);

export default {
  mediaParamsSchema,
  mediaQuerySchema,
  updateMediaSchema,
};