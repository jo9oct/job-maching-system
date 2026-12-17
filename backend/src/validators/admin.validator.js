import Joi from 'joi';

const objectId = Joi.string()
  .trim()
  .pattern(/^[a-fA-F0-9]{24}$/)
  .messages({
    'string.pattern.base': 'Invalid ID format.',
  });

const userStatus = Joi.string().valid(
  'active',
  'inactive',
  'suspended',
  'deleted',
);

const updateUserStatusSchema = Joi.object({
  status: userStatus.required(),
});

const updateUserRoleSchema = Joi.object({
  role: Joi.string()
    .valid(
      'user',
      'job_seeker',
      'employer',
      'admin',
    )
    .required(),
});

const adminIdParamsSchema = Joi.object({
  id: objectId.optional(),
  userId: objectId.optional(),
  jobId: objectId.optional(),
  reportId: objectId.optional(),
  advertisementId: objectId.optional(),
})
  .or('id', 'userId', 'jobId', 'reportId', 'advertisementId')
  .unknown(false);

const adminPaginationSchema = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .default(1),

  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20),

  status: Joi.string().trim().optional(),

  blocked: Joi.string().valid('blocked', 'unblocked').optional(),

  approvalStatus: Joi.string()
    .valid('pending', 'approved', 'rejected', 'not_required')
    .optional(),

  role: Joi.string().trim().optional(),

  search: Joi.string().trim().optional(),
});

const systemSettingSchema = Joi.object({
  key: Joi.string()
    .trim()
    .min(2)
    .max(150)
    .required(),

  value: Joi.any().required(),

  description: Joi.string()
    .trim()
    .max(1000)
    .allow(''),

  category: Joi.string()
    .trim()
    .max(100)
    .default('general'),

  isPublic: Joi.boolean()
    .default(false),
});

const updateSystemSettingSchema = Joi.object({
  value: Joi.any().required(),

  description: Joi.string()
    .trim()
    .max(1000)
    .allow(''),

  category: Joi.string()
    .trim()
    .max(100),

  isPublic: Joi.boolean(),
}).min(1);

export {
  updateUserStatusSchema,
  updateUserRoleSchema,
  adminIdParamsSchema,
  adminPaginationSchema,
  systemSettingSchema,
  updateSystemSettingSchema,
};

export default {
  updateUserStatusSchema,
  updateUserRoleSchema,
  adminIdParamsSchema,
  adminPaginationSchema,
  systemSettingSchema,
  updateSystemSettingSchema,
};
