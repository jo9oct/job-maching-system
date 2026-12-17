import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

import env from './env.js';

const securityMiddleware = (app) => {
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  const isDev = (env.nodeEnv || process.env.NODE_ENV) !== 'production';

  const windowMs = Number(
    env.rateLimit?.windowMs || 15 * 60 * 1000
  );

  const maxRequests = isDev ? 50000 : Number(env.rateLimit?.max || 300);

  app.use(
    rateLimit({
      windowMs,
      limit: maxRequests,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      skip: (req) => isDev || (req.method === 'GET' && req.path === '/health'),

      handler: (req, res) => {
        res.status(429).json({
          success: false,
          message: 'Too many requests. Please try again later.',
        });
      },
    })
  );
};

export default securityMiddleware;