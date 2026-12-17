import Joi from 'joi';

const locationSchema = Joi.object({
  country: Joi.string().trim().max(100).allow('', null),
  city: Joi.string().trim().max(100).allow('', null),
  address: Joi.string().trim().max(255).allow('', null),
});

const salarySchema = Joi.object({
  min: Joi.number().min(0).allow(null),
  max: Joi.number().min(0).allow(null),
  currency: Joi.string()
    .trim()
    .uppercase()
    .max(10)
    .allow('', null),
  period: Joi.string()
    .valid('hourly', 'monthly', 'yearly', 'project')
    .allow('', null),
}).custom((value, helpers) => {
  if (
    value.min !== null &&
    value.max !== null &&
    value.min !== undefined &&
    value.max !== undefined &&
    value.min > value.max
  ) {
    return helpers.error('any.invalid');
  }

  return value;
}, 'salary range validation');

export const createJobSchema = Joi.object({
  title: Joi.string()
    .trim()
    .min(2)
    .max(200)
    .required(),

  description: Joi.string()
    .trim()
    .min(20)
    .max(15000)
    .required(),

  location: locationSchema,

  employmentType: Joi.string()
    .valid(
      'full_time',
      'part_time',
      'contract',
      'temporary',
      'internship',
      'freelance',
    )
    .required(),

  workMode: Joi.string()
    .valid(
      'onsite',
      'remote',
      'hybrid',
    )
    .required(),

  experienceLevel: Joi.string()
    .valid(
      'entry',
      'junior',
      'mid',
      'senior',
      'lead',
    )
    .required(),

  skills: Joi.array()
    .items(
      Joi.string()
        .trim()
        .min(1)
        .max(100),
    )
    .max(100)
    .default([]),

  salary: salarySchema,

  requirements: Joi.array()
    .items(
      Joi.string()
        .trim()
        .min(1)
        .max(2000),
    )
    .max(100)
    .default([]),

  responsibilities: Joi.array()
    .items(
      Joi.string()
        .trim()
        .min(1)
        .max(2000),
    )
    .max(100)
    .default([]),

  benefits: Joi.array()
    .items(
      Joi.string()
        .trim()
        .min(1)
        .max(1000),
    )
    .max(100)
    .default([]),

  applicationDeadline: Joi.date()
    .iso()
    .greater('now')
    .allow(null),

  openings: Joi.number()
    .integer()
    .min(1)
    .max(10000)
    .default(1),

  vacancies: Joi.number()
    .integer()
    .min(1)
    .max(10000),

  status: Joi.string()
    .valid(
      'draft',
      'open',
    )
    .default('draft'),
});

export const updateJobSchema = Joi.object({
  title: Joi.string()
    .trim()
    .min(2)
    .max(200),

  description: Joi.string()
    .trim()
    .min(20)
    .max(15000),

  location: locationSchema,

  employmentType: Joi.string()
    .valid(
      'full_time',
      'part_time',
      'contract',
      'temporary',
      'internship',
      'freelance',
    ),

  workMode: Joi.string()
    .valid(
      'onsite',
      'remote',
      'hybrid',
    ),

  experienceLevel: Joi.string()
    .valid(
      'entry',
      'junior',
      'mid',
      'senior',
      'lead',
    ),

  skills: Joi.array()
    .items(
      Joi.string()
        .trim()
        .min(1)
        .max(100),
    )
    .max(100),

  salary: salarySchema,

  requirements: Joi.array()
    .items(
      Joi.string()
        .trim()
        .min(1)
        .max(2000),
    )
    .max(100),

  responsibilities: Joi.array()
    .items(
      Joi.string()
        .trim()
        .min(1)
        .max(2000),
    )
    .max(100),

  benefits: Joi.array()
    .items(
      Joi.string()
        .trim()
        .min(1)
        .max(1000),
    )
    .max(100),

  applicationDeadline: Joi.date()
    .iso()
    .greater('now')
    .allow(null),

  openings: Joi.number()
    .integer()
    .min(1)
    .max(10000),

  vacancies: Joi.number()
    .integer()
    .min(1)
    .max(10000),

  status: Joi.string()
    .valid(
      'draft',
      'open',
      'closed',
      'filled',
      'archived',
    ),
}).min(1);

export const jobSearchSchema = Joi.object({
  keyword: Joi.string()
    .trim()
    .max(200)
    .allow('', null),

  location: Joi.string()
    .trim()
    .max(200)
    .allow('', null),

  employmentType: Joi.string()
    .valid(
      'full_time',
      'part_time',
      'contract',
      'internship',
      'freelance',
    )
    .allow('', null),

  workMode: Joi.string()
    .valid(
      'onsite',
      'remote',
      'hybrid',
    )
    .allow('', null),

  experienceLevel: Joi.string()
    .valid(
      'entry',
      'junior',
      'mid',
      'senior',
      'lead',
    )
    .allow('', null),

  skills: Joi.string()
    .trim()
    .max(1000)
    .allow('', null),

  employer: Joi.string()
    .trim()
    .length(24)
    .hex()
    .allow('', null),

  status: Joi.string()
    .valid(
      'draft',
      'open',
      'closed',
      'filled',
      'archived',
    )
    .default('open'),

  page: Joi.number()
    .integer()
    .min(1)
    .default(1),

  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20),

  sortBy: Joi.string()
    .valid(
      'createdAt',
      'updatedAt',
      'applicationDeadline',
      'title',
      'viewCount',
    )
    .default('createdAt'),

  sortOrder: Joi.string()
    .valid('asc', 'desc')
    .default('desc'),
});

export const jobIdParamSchema = Joi.object({
  jobId: Joi.string()
    .trim()
    .pattern(/^[0-9a-fA-F]{24}$/)
    .required()
    .messages({
      'string.pattern.base': 'Job ID must be a valid MongoDB ObjectId.',
    }),
});

export const myJobsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
  status: Joi.string().valid('draft', 'open', 'published', 'paused', 'closed', 'filled', 'archived', 'expired'),
});

export const jobReviewRequestSchema = Joi.object({
  reason: Joi.string().trim().min(10).max(1000).required(),
}).unknown(false);

export const changeJobStatusSchema = Joi.object({
  status: Joi.string()
    .valid(
      'draft',
      'open',
      'closed',
      'filled',
      'archived',
    )
    .required(),
});

export default {
  createJobSchema,
  updateJobSchema,
  jobSearchSchema,
  myJobsQuerySchema,
  jobIdParamSchema,
  jobReviewRequestSchema,
  changeJobStatusSchema,
};
