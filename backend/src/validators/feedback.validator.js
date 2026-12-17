import Joi from 'joi';

const objectId = Joi.string()
  .trim()
  .pattern(/^[a-fA-F0-9]{24}$/)
  .messages({ 'string.pattern.base': 'Invalid feedback ID.' });

export const submitFeedbackSchema = Joi.object({
  category: Joi.string()
    .valid('feature_suggestion', 'bug_report', 'user_experience', 'general_suggestion')
    .required(),
  subject: Joi.string()
    .trim()
    .min(3)
    .max(160)
    .pattern(/^[^\r\n]+$/)
    .required(),
  message: Joi.string()
    .trim()
    .min(5)
    .max(5000)
    .required(),
  name: Joi.string()
    .trim()
    .max(120)
    .allow('')
    .optional(),
  email: Joi.string()
    .trim()
    .email()
    .max(254)
    .allow('')
    .optional(),
  website: Joi.string()
    .max(0)
    .allow('')
    .optional(),
}).unknown(false);

export const feedbackListQuerySchema = Joi.object({
  category: Joi.string()
    .valid('feature_suggestion', 'bug_report', 'user_experience', 'general_suggestion'),
  status: Joi.string()
    .valid('pending', 'under_review', 'resolved', 'rejected'),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
}).unknown(false);

export const updateFeedbackSchema = Joi.object({
  status: Joi.string()
    .valid('pending', 'under_review', 'resolved', 'rejected'),
  adminResponse: Joi.string()
    .trim()
    .max(5000)
    .allow(''),
}).min(1).unknown(false);

export const feedbackIdParamsSchema = Joi.object({
  feedbackId: objectId.required(),
}).unknown(false);

export default {
  submitFeedbackSchema,
  feedbackListQuerySchema,
  updateFeedbackSchema,
  feedbackIdParamsSchema,
};
