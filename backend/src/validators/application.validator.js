import Joi from 'joi';

const objectId = Joi.string()
  .trim()
  .pattern(/^[0-9a-fA-F]{24}$/)
  .messages({
    'string.pattern.base':
      'ID must be a valid MongoDB ObjectId.',
  });

export const createApplicationSchema = Joi.object({
  coverLetter: Joi.string()
    .trim()
    .min(1)
    .max(10000)
    .required(),

  resumeUrl: Joi.string()
    .trim()
    .max(2048)
    .allow('', null),

  resumePublicId: Joi.string()
    .trim()
    .max(255)
    .allow('', null),

  resume: Joi.object({
    fileName: Joi.string()
      .trim()
      .max(255)
      .allow(''),

    originalName: Joi.string()
      .trim()
      .max(255)
      .allow(''),

    mimeType: Joi.string()
      .trim()
      .max(100)
      .allow(''),

    size: Joi.number()
      .integer()
      .min(0)
      .max(50 * 1024 * 1024)
      .allow(null),

    text: Joi.string()
      .trim()
      .max(50000)
      .allow(''),

    extractedText: Joi.string()
      .trim()
      .max(50000)
      .allow(''),
  }).default({}),
}).unknown(true);

export const updateApplicationStatusSchema = Joi.object({
  status: Joi.string()
    .valid(
      'submitted',
      'reviewing',
      'shortlisted',
      'interview',
      'rejected',
      'accepted',
      'offered',
      'hired',
    )
    .required(),

  employerNotes: Joi.string()
    .trim()
    .max(10000)
    .allow(''),

  notes: Joi.string()
    .trim()
    .max(10000)
    .allow(''),

  interviewAt: Joi.date()
    .iso()
    .allow(null),
}).unknown(true);

export const applicationSearchSchema = Joi.object({
  status: Joi.string()
    .valid(
      'submitted',
      'reviewing',
      'shortlisted',
      'interview',
      'rejected',
      'accepted',
      'offered',
      'hired',
      'withdrawn',
    ),

  job: objectId,

  page: Joi.number()
    .integer()
    .min(1)
    .default(1),

  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20),

  sortOrder: Joi.string()
    .valid('asc', 'desc')
    .default('desc'),
}).unknown(true);

export const applicationIdParamSchema = Joi.object({
  applicationId: objectId.required(),
});

export const jobIdParamSchema = Joi.object({
  jobId: objectId.required(),
});

export default {
  createApplicationSchema,
  updateApplicationStatusSchema,
  applicationSearchSchema,
  applicationIdParamSchema,
  jobIdParamSchema,
};
