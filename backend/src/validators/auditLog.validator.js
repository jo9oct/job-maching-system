import Joi from 'joi';

const objectId = Joi.string()
  .trim()
  .pattern(/^[a-fA-F0-9]{24}$/)
  .messages({
    'string.pattern.base': 'Invalid ID format.',
  });

const auditLogQuerySchema = Joi.object({
  user: objectId,
  actorId: objectId,

  action: Joi.string()
    .trim()
    .max(150),

  resource: Joi.string()
    .trim()
    .max(150),

  resourceType: Joi.string()
    .trim()
    .max(150),

  resourceId: objectId,

  status: Joi.string()
    .valid('success', 'failure'),

  search: Joi.string()
    .trim()
    .max(150),

  startDate: Joi.date().iso(),

  endDate: Joi.date().iso(),

  page: Joi.number()
    .integer()
    .min(1)
    .default(1),

  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(50),
});

const auditLogIdParamsSchema = Joi.object({
  id: objectId.required(),
});

const createAuditLogSchema = Joi.object({
  action: Joi.string()
    .trim()
    .min(2)
    .max(250)
    .required(),

  resourceType: Joi.string()
    .trim()
    .max(100)
    .default('General'),

  resource: Joi.string()
    .trim()
    .max(100),

  resourceId: objectId.allow(null),

  status: Joi.string()
    .valid('success', 'failure')
    .default('success'),

  metadata: Joi.object().unknown(true).default({}),
});

export {
  auditLogQuerySchema,
  auditLogIdParamsSchema,
  createAuditLogSchema,
};

export default {
  auditLogQuerySchema,
  auditLogIdParamsSchema,
  createAuditLogSchema,
};
