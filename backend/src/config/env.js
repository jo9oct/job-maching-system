import dotenv from 'dotenv';
import Joi from 'joi';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config({
  path: resolve(dirname(fileURLToPath(import.meta.url)), '../../.env'),
});

const envSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),

  PORT: Joi.number().integer().min(1).max(65535).default(4090),

  APP_NAME: Joi.string()
    .trim()
    .default('professional-job-networking-platform-backend'),

  APP_URL: Joi.string().uri().required(),
  FRONT_END_BASE_URL: Joi.string().uri().required(),

  MONGODB_URI: Joi.string().trim().required(),

  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().trim().default('7d'),
  JWT_ISSUER: Joi.string()
    .trim()
    .default('professional-job-networking-platform'),
  JWT_AUDIENCE: Joi.string()
    .trim()
    .default('professional-job-networking-platform-users'),
  Refresh_Secret_Key: Joi.string().allow('').default(''),

  AI_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  XAI_API_KEY: Joi.string().allow('').default(''),
  XAI_BASE_URL: Joi.string()
    .uri()
    .default('https://api.x.ai/v1'),
  XAI_MODEL: Joi.string().trim().default('grok-3-mini'),
  GROK_API_KEY: Joi.string().allow('').default(''),
  GROK_MODEL: Joi.string().trim().allow('').default(''),
  AI_TEMPERATURE: Joi.number().min(0).max(2).default(0.2),
  AI_MAX_TOKENS: Joi.number().integer().min(1).default(4096),
  AI_MAX_INPUT_CHARACTERS: Joi.number().integer().min(1).default(60000),
  AI_TIMEOUT_MS: Joi.number().integer().min(1000).max(120000).default(60000),
  XAI_TIMEOUT_MS: Joi.number()
    .integer()
    .min(1000)
    .max(120000)
    .default(30000),

  CHAPA_BASE_URL: Joi.string()
    .uri()
    .default('https://api.chapa.co/v1'),
  CHAPA_SECRET_KEY: Joi.string().allow('').default(''),
  CHAPA_PUBLIC_KEY: Joi.string().allow('').default(''),
  CHAPA_WEBHOOK_SECRET: Joi.string().allow('').default(''),
  CHAPA_CALLBACK_URL: Joi.string().uri().allow('').default(''),
  CHAPA_RETURN_URL: Joi.string().uri().allow('').default(''),

  CLOUDINARY_CLOUD_NAME: Joi.string().allow('').default(''),
  CLOUDINARY_API_KEY: Joi.string().allow('').default(''),
  CLOUDINARY_API_SECRET: Joi.string().allow('').default(''),
  CLOUDINARY_FOLDER: Joi.string()
    .trim()
    .default('professional-job-networking-platform'),

  CORS_ORIGIN: Joi.string()
    .trim()
    .default(Joi.ref('FRONT_END_BASE_URL')),

  CORS_CREDENTIALS: Joi.boolean().truthy('true').falsy('false').default(true),

  GOOGLE_CALLBACK_URL: Joi.string().uri().allow('').default(''),

  TRUST_PROXY: Joi.string().trim().default('false'),

  RATE_LIMIT_WINDOW_MS: Joi.number()
    .integer()
    .min(1000)
    .default(900000),

  RATE_LIMIT_MAX: Joi.number()
    .integer()
    .min(1)
    .optional(),

  RATE_LIMIT_MAX_REQUESTS: Joi.number()
    .integer()
    .min(1)
    .optional(),

  AUTH_RATE_LIMIT_MAX: Joi.number()
    .integer()
    .min(1)
    .default(10),

  MAX_FILE_SIZE_BYTES: Joi.number()
    .integer()
    .min(1024)
    .default(10485760),

  MAX_RESUME_SIZE_BYTES: Joi.number()
    .integer()
    .min(1024)
    .default(10485760),

  MAX_IMAGE_SIZE_BYTES: Joi.number()
    .integer()
    .min(1024)
    .default(5242880),

  EMAIL_PROVIDER: Joi.string().allow('').default(''),
  EMAIL_HOST: Joi.string().allow('').default(''),
  EMAIL_PORT: Joi.number().integer().min(1).max(65535).optional(),
  EMAIL_USER: Joi.string().allow('').default(''),
  EMAIL_PASSWORD: Joi.string().allow('').default(''),
  EMAIL_FROM: Joi.string().allow('').default(''),
  EMAIL_LOGO_URL: Joi.string().allow('').default(''),
  SMTP_HOST: Joi.string().allow('').default(''),
  SMTP_PORT: Joi.number().integer().min(1).max(65535).optional(),
  SMTP_USER: Joi.string().allow('').default(''),
  SMTP_PASS: Joi.string().allow('').default(''),
  GOOGLE_CLIENT_ID: Joi.string().allow('').default(''),
  GOOGLE_CLIENT_SECRET: Joi.string().allow('').default(''),
  CLIENT_URL: Joi.string().uri().allow('').default(''),
  CONTACT_EMAIL: Joi.string()
    .trim()
    .email()
    .empty('')
    .default(''),

  LOG_LEVEL: Joi.string()
    .valid('error', 'warn', 'info', 'debug')
    .default('info'),
}).unknown();

const { error, value } = envSchema.validate(process.env, {
  abortEarly: false,
  convert: true,
});

if (error) {
  const details = error.details.map((detail) => detail.message).join('; ');
  throw new Error(`Environment configuration validation failed: ${details}`);
}

const parseTrustProxy = (setting) => {
  const normalized = setting.toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false' || normalized === '') return false;
  if (/^\d+$/.test(normalized)) return Number(normalized);

  const trustedProxies = setting.split(',').map((item) => item.trim()).filter(Boolean);
  return trustedProxies.length === 1 ? trustedProxies[0] : trustedProxies;
};

const env = Object.freeze({
  nodeEnv: value.NODE_ENV,
  port: value.PORT,
  appName: value.APP_NAME,
  appUrl: value.APP_URL.replace(/\/+$/, ''),
  frontendUrl: value.FRONT_END_BASE_URL.replace(/\/+$/, ''),

  database: {
    mongodbUri: value.MONGODB_URI,
  },

  jwt: {
    secret: value.JWT_SECRET,
    refreshSecret: value.Refresh_Secret_Key || value.JWT_SECRET,
    expiresIn: value.JWT_EXPIRES_IN,
    issuer: value.JWT_ISSUER,
    audience: value.JWT_AUDIENCE,
  },

  JWT_SECRET: value.JWT_SECRET,
  JWT_EXPIRES_IN: value.JWT_EXPIRES_IN,
  JWT_ISSUER: value.JWT_ISSUER,
  JWT_AUDIENCE: value.JWT_AUDIENCE,
  jwtSecret: value.JWT_SECRET,

  xai: {
    apiKey: value.XAI_API_KEY || value.GROK_API_KEY,
    baseUrl: value.XAI_BASE_URL,
    model: value.XAI_MODEL || value.GROK_MODEL,
    timeoutMs: value.XAI_TIMEOUT_MS,
  },

  ai: {
    enabled: value.AI_ENABLED,
    apiKey: value.XAI_API_KEY || value.GROK_API_KEY,
    baseUrl: value.XAI_BASE_URL,
    model: value.XAI_MODEL || value.GROK_MODEL || 'openai/gpt-oss-120b',
    temperature: value.AI_TEMPERATURE,
    maxTokens: value.AI_MAX_TOKENS,
    maxInputCharacters: value.AI_MAX_INPUT_CHARACTERS,
    timeoutMs: value.AI_TIMEOUT_MS,
  },

  chapa: {
    baseUrl: value.CHAPA_BASE_URL,
    secretKey: value.CHAPA_SECRET_KEY,
    publicKey: value.CHAPA_PUBLIC_KEY,
    webhookSecret: value.CHAPA_WEBHOOK_SECRET,
    callbackUrl: value.CHAPA_CALLBACK_URL,
    returnUrl: value.CHAPA_RETURN_URL,
  },

  cloudinary: {
    cloudName: value.CLOUDINARY_CLOUD_NAME,
    apiKey: value.CLOUDINARY_API_KEY,
    apiSecret: value.CLOUDINARY_API_SECRET,
    folder: value.CLOUDINARY_FOLDER,
  },

  cors: {
    origin: value.CORS_ORIGIN,
    credentials: value.CORS_CREDENTIALS,
  },

  google: {
    clientId: value.GOOGLE_CLIENT_ID,
    clientSecret: value.GOOGLE_CLIENT_SECRET,
    callbackUrl: value.GOOGLE_CALLBACK_URL,
  },
  clientUrl: value.CLIENT_URL.replace(/\/+$/, ''),

  security: {
    trustProxy: parseTrustProxy(value.TRUST_PROXY),
  },

  rateLimit: {
    windowMs: value.RATE_LIMIT_WINDOW_MS,
    max: value.RATE_LIMIT_MAX_REQUESTS || value.RATE_LIMIT_MAX || 100,
    authMax: value.AUTH_RATE_LIMIT_MAX,
  },

  uploads: {
    maxFileSizeBytes: value.MAX_FILE_SIZE_BYTES,
    maxResumeSizeBytes: value.MAX_RESUME_SIZE_BYTES,
    maxImageSizeBytes: value.MAX_IMAGE_SIZE_BYTES,
  },

  email: {
    provider: value.EMAIL_PROVIDER,
    host: value.EMAIL_HOST || value.SMTP_HOST,
    port: value.EMAIL_PORT || value.SMTP_PORT || 587,
    user: value.EMAIL_USER || value.SMTP_USER,
    password: value.EMAIL_PASSWORD || value.SMTP_PASS,
    from: value.EMAIL_FROM,
    logoUrl: value.EMAIL_LOGO_URL,
  },

  contact: {
    email: value.CONTACT_EMAIL,
  },

  logLevel: value.LOG_LEVEL,
});

export default env;