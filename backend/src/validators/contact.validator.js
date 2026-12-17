import Joi from 'joi';

export const sendContactMessageSchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(1)
    .max(120)
    .required(),
  email: Joi.string()
    .trim()
    .email()
    .max(254)
    .required(),
  subject: Joi.string()
    .trim()
    .min(1)
    .max(160)
    .pattern(/^[^\r\n]+$/)
    .required(),
  message: Joi.string()
    .trim()
    .min(1)
    .max(5000)
    .required(),
});

export default {
  sendContactMessageSchema,
};
