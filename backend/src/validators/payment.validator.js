import Joi from 'joi';

const objectId = Joi.string()
  .trim()
  .pattern(/^[0-9a-fA-F]{24}$/)
  .messages({
    'string.pattern.base':
      'ID must be a valid MongoDB ObjectId.',
  });

const initializePaymentSchema =
  Joi.object({
    amount: Joi.number()
      .positive()
      .precision(2)
      .max(100000000)
      .required(),

    currency: Joi.string()
      .trim()
      .uppercase()
      .valid('ETB', 'USD')
      .optional(),

    email: Joi.string()
      .trim()
      .email()
      .optional(),

    firstName: Joi.string()
      .trim()
      .max(100)
      .optional(),

    first_name: Joi.string()
      .trim()
      .max(100)
      .optional(),

    lastName: Joi.string()
      .trim()
      .max(100)
      .optional(),

    last_name: Joi.string()
      .trim()
      .max(100)
      .optional(),

    phoneNumber: Joi.string()
      .trim()
      .pattern(/^0[79]\d{8}$/)
      .optional(),

    phone_number: Joi.string()
      .trim()
      .pattern(/^0[79]\d{8}$/)
      .optional(),

    description: Joi.string()
      .trim()
      .max(500)
      .optional(),

    paymentType: Joi.string()
      .valid('subscription', 'advertisement', 'other')
      .default('other'),

    subscriptionId: objectId.optional(),

    metadata: Joi.object().optional(),
  }).unknown(true);

const paymentParamsSchema =
  Joi.object({
    paymentId: objectId.required(),
  }).unknown(false);

const txRefParamsSchema =
  Joi.object({
    txRef: Joi.string()
      .trim()
      .min(3)
      .max(200)
      .required(),
  }).unknown(false);

const paymentQuerySchema =
  Joi.object({
    page: Joi.number()
      .integer()
      .min(1)
      .default(1),

    limit: Joi.number()
      .integer()
      .min(1)
      .max(100)
      .default(20),
  }).unknown(false);

export default {
  initializePaymentSchema,
  paymentParamsSchema,
  txRefParamsSchema,
  paymentQuerySchema,
};
