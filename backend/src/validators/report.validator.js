import Joi from 'joi';

const objectId = Joi.string()
  .trim()
  .pattern(/^[a-fA-F0-9]{24}$/)
  .messages({
    'string.pattern.base': 'Invalid ID format.',
  });

const createReportSchema = Joi.object({
  targetType: Joi.string()
    .trim()
    .valid('user', 'job', 'application', 'post', 'comment', 'message', 'advertisement', 'other')
    .optional(),

  type: Joi.string()
    .trim()
    .valid('user', 'job', 'application', 'post', 'comment', 'message', 'advertisement', 'other')
    .optional(),

  targetId: objectId.required(),

  reason: Joi.string()
    .trim()
    .min(3)
    .max(2000)
    .required(),

  description: Joi.when('reason', {
    is: 'serious_threat',
    then: Joi.string().trim().min(20).max(5000).required(),
    otherwise: Joi.string().trim().max(5000).allow('').optional(),
  }),

  metadata: Joi.object()
    .unknown(true)
    .default({}),
})
  .or('targetType', 'type')
  .custom((value) => {
    if (!value.targetType && value.type) {
      value.targetType = value.type;
    }
    if (!value.type && value.targetType) {
      value.type = value.targetType;
    }
    return value;
  });

const updateReportSchema = Joi.object({
  status: Joi.string()
    .valid(
      'pending',
      'investigating',
      'reviewing',
      'resolved',
      'rejected',
      'dismissed',
    ),

  priority: Joi.string()
    .valid('low', 'medium', 'normal', 'high', 'critical'),

  resolution: Joi.string()
    .trim()
    .max(5000)
    .allow(''),

  metadata: Joi.object()
    .unknown(true),
}).min(1);

const reportIdParamsSchema = Joi.object({
  id: objectId.optional(),
  reportId: objectId.optional(),
})
  .or('id', 'reportId')
  .unknown(false);

const reportListQuerySchema = Joi.object({
  status: Joi.string().valid(
    'pending',
    'investigating',
    'reviewing',
    'resolved',
    'rejected',
    'dismissed',
  ),

  targetType: Joi.string()
    .trim()
    .valid('user', 'job', 'application', 'post', 'comment', 'message', 'advertisement', 'other'),

  type: Joi.string()
    .trim()
    .valid('user', 'job', 'application', 'post', 'comment', 'message', 'advertisement', 'other'),

  priority: Joi.string().valid(
    'medium',
    'normal',
    'low',
    'high',
    'critical',
  ),

  page: Joi.number()
    .integer()
    .min(1)
    .default(1),

  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20),
});

const reportCaseListQuerySchema = Joi.object({
  targetType: Joi.string()
    .trim()
    .valid('job', 'post', 'comment', 'user', 'application', 'message', 'advertisement', 'other'),
  reason: Joi.string().trim().max(200).allow(''),
  minReports: Joi.number().integer().min(1),
  maxReports: Joi.number().integer().min(1),
  status: Joi.string().valid('pending', 'under_review', 'resolved', 'dismissed', 'mixed'),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
}).custom((value, helpers) => {
  if (value.minReports && value.maxReports && value.minReports > value.maxReports) {
    return helpers.error('any.invalid');
  }
  return value;
});

const reportCaseParamsSchema = Joi.object({
  targetType: Joi.string()
    .trim()
    .valid('job', 'post', 'comment', 'user', 'application', 'message', 'advertisement', 'other')
    .required(),
  targetId: objectId.required(),
}).unknown(false);

const moderateReportCaseSchema = Joi.object({
  status: Joi.string().valid('under_review', 'resolved', 'dismissed').required(),
  action: Joi.string()
    .valid('none', 'warn_user', 'restrict_account', 'remove_content')
    .default('none'),
  resolution: Joi.string().trim().max(5000).allow('').default(''),
}).unknown(false);

export {
  createReportSchema,
  updateReportSchema,
  reportIdParamsSchema,
  reportListQuerySchema,
  reportCaseListQuerySchema,
  reportCaseParamsSchema,
  moderateReportCaseSchema,
};

export default {
  createReportSchema,
  updateReportSchema,
  reportIdParamsSchema,
  reportListQuerySchema,
  reportCaseListQuerySchema,
  reportCaseParamsSchema,
  moderateReportCaseSchema,
};
