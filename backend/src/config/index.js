import env from './env.js';
import database from './database.js';
import xaiConfig from './openai.js';
import chapaConfig from './chapa.js';
import cloudinary from './cloudinary.js';
import corsMiddleware, { corsOptions } from './cors.js';
import securityMiddleware, { securityOptions } from './security.js';

const config = Object.freeze({
  env,
  database,
  xai: xaiConfig,
  chapa: chapaConfig,
  cloudinary,
  cors: {
    middleware: corsMiddleware,
    options: corsOptions,
  },
  security: {
    middleware: securityMiddleware,
    options: securityOptions,
  },
});

export {
  env,
  database,
  xaiConfig,
  chapaConfig,
  cloudinary,
  corsMiddleware,
  corsOptions,
  securityMiddleware,
  securityOptions,
};

export default config;