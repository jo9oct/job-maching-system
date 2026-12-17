import Joi from 'joi';

const passwordSchema = Joi.string()
  .min(8)
  .max(128)
  .required();

export const registerSchema = Joi.object({
  firstName: Joi.string()
    .trim()
    .min(1)
    .max(100)
    .required(),

  lastName: Joi.string()
    .trim()
    .min(1)
    .max(100)
    .required(),

  userName: Joi.string()
    .trim()
    .min(3)
    .max(30)
    .optional(),

  email: Joi.string()
    .trim()
    .lowercase()
    .email()
    .max(254)
    .required(),

  password: passwordSchema,

  phone: Joi.string()
    .trim()
    .max(30)
    .allow('', null)
    .optional(),

  role: Joi.string()
    .valid('job_seeker', 'employer')
    .default('job_seeker'),
});

export const loginSchema = Joi.object({
  email: Joi.string()
    .trim()
    .lowercase()
    .email()
    .max(254)
    .required(),

  password: Joi.string()
    .min(6)
    .max(128)
    .required(),
});

export const changePasswordSchema = Joi.object({
  currentPassword: Joi.string()
    .min(6)
    .max(128)
    .optional(),

  oldPassword: Joi.string()
    .min(6)
    .max(128)
    .optional(),

  newPassword: Joi.string()
    .min(6)
    .max(128)
    .required(),
}).or('currentPassword', 'oldPassword');

export const forgotPasswordSchema = Joi.object({
  email: Joi.string()
    .trim()
    .lowercase()
    .email()
    .max(254)
    .required(),
});

const resetPasswordFields = {
  token: Joi.string()
    .trim()
    .optional(),

  resetToken: Joi.string()
    .trim()
    .optional(),

  email: Joi.string()
    .trim()
    .lowercase()
    .email()
    .max(254)
    .optional(),

  password: Joi.string()
    .min(6)
    .max(128)
    .optional(),

  newPassword: Joi.string()
    .min(6)
    .max(128)
    .optional(),
};

export const resetPasswordSchema = Joi.object(resetPasswordFields)
  .or('password', 'newPassword')
  .or('token', 'resetToken');

export const resetPasswordByParamSchema = Joi.object({
  email: resetPasswordFields.email,
  password: resetPasswordFields.password,
  newPassword: resetPasswordFields.newPassword,
}).or('password', 'newPassword');

export const verifySchema = Joi.object({
  verificationToken: Joi.string()
    .trim()
    .optional(),

  code: Joi.string()
    .trim()
    .optional(),

  token: Joi.string()
    .trim()
    .optional(),
}).or('verificationToken', 'code', 'token');

export const selectRoleSchema = Joi.object({
  role: Joi.string()
    .valid('job_seeker', 'employer')
    .required(),
});

export const updateUserSchema = Joi.object({
  role: Joi.string()
    .valid('job_seeker', 'employer', 'admin', 'user', 'superAdmin')
    .optional(),

  status: Joi.string()
    .valid('active', 'inactive', 'suspended', 'disabled', 'pending')
    .optional(),
}).min(1);

export default {
  registerSchema,
  loginSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  resetPasswordByParamSchema,
  verifySchema,
  selectRoleSchema,
  updateUserSchema,
};
