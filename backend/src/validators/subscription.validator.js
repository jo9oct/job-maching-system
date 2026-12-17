import Joi from 'joi';

const objectId = Joi.string()
  .trim()
  .pattern(/^[0-9a-fA-F]{24}$/)
  .messages({
    'string.pattern.base':
      'ID must be a valid MongoDB ObjectId.',
  });

const subscriptionPlanSchema = Joi.string()
  .trim()
  .lowercase()
  .valid('pro')
  .required();

const createSubscriptionSchema =
  Joi.object({
    plan: subscriptionPlanSchema,
    billingCycle: Joi.string()
      .trim()
      .lowercase()
      .valid('monthly', 'yearly')
      .optional(),
    phoneNumber: Joi.string().trim().optional(),
    phone_number: Joi.string().trim().optional(),
    email: Joi.string().trim().email().optional(),
  }).unknown(true);

const verifySubscriptionSchema =
  Joi.object({
    txRef: Joi.string().trim().min(1).optional(),
    tx_ref: Joi.string().trim().min(1).optional(),
    trx_ref: Joi.string().trim().min(1).optional(),
  })
    .or('txRef', 'tx_ref', 'trx_ref')
    .messages({
      'object.missing':
        'Transaction reference (txRef) is required in the request body.',
    })
    .unknown(true);

const subscriptionParamsSchema =
  Joi.object({
    subscriptionId:
      objectId.required(),
  }).unknown(false);

const subscriptionQuerySchema =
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

    status: Joi.string()
      .valid(
        'pending',
        'active',
        'expired',
        'cancelled',
        'suspended',
      )
      .optional(),
  }).unknown(false);

export default {
  createSubscriptionSchema,
  verifySubscriptionSchema,
  subscriptionParamsSchema,
  subscriptionQuerySchema,
};
