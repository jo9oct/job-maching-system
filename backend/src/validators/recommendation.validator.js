import Joi from 'joi';

const objectId = Joi.string()
  .trim()
  .pattern(/^[0-9a-fA-F]{24}$/)
  .messages({
    'string.pattern.base':
      'ID must be a valid MongoDB ObjectId.',
  });

export const candidateRankingSchema = Joi.object({
  jobId: objectId.required(),

  candidateIds: Joi.array()
    .items(objectId)
    .min(1)
    .max(100)
    .unique()
    .required(),
}).unknown(false);

export const resumeScreeningSchema = Joi.object({
  applicationId: objectId.required(),
}).unknown(false);

export const recommendationQuerySchema = Joi.object({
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
    .valid('active', 'dismissed', 'expired')
    .default('active'),
}).unknown(false);

export const jobMatchQuerySchema = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .default(1),

  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20),

  skills: Joi.alternatives().try(
    Joi.string().trim().max(2000),
    Joi.array().items(Joi.string().trim().max(100)).max(100),
  ),

  experienceLevel: Joi.string().trim().max(50),
  workMode: Joi.string().valid('onsite', 'remote', 'hybrid'),
}).unknown(false);

export const candidateRecommendationQuerySchema = Joi.object({
  limit: Joi.number()
    .integer()
    .min(1)
    .max(50)
    .default(20),
  scope: Joi.string()
    .valid('all', 'applicants')
    .default('all'),
}).unknown(false);

export const generateRecommendationSchema = Joi.object({
  limit: Joi.number()
    .integer()
    .min(1)
    .max(50)
    .default(10),
}).unknown(true);

export const jobIdParamSchema = Joi.object({
  jobId: objectId.required(),
});

export const tailorForJobSchema = Joi.object({
  mode: Joi.string()
    .valid('resume', 'standout', 'cover')
    .default('resume'),

  skills: Joi.array()
    .items(Joi.string().trim().max(100))
    .max(100)
    .optional(),
}).unknown(false);

export const askAboutJobSchema = Joi.object({
  question: Joi.string()
    .trim()
    .min(2)
    .max(2000)
    .required(),

  history: Joi.array()
    .items(
      Joi.object({
        role: Joi.string().valid('user', 'assistant').required(),
        content: Joi.string().trim().max(4000).required(),
      }),
    )
    .max(20)
    .optional(),
}).unknown(false);

export default {
  candidateRankingSchema,
  resumeScreeningSchema,
  recommendationQuerySchema,
  jobMatchQuerySchema,
  candidateRecommendationQuerySchema,
  generateRecommendationSchema,
  jobIdParamSchema,
  tailorForJobSchema,
  askAboutJobSchema,
};
