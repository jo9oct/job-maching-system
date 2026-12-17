import express from 'express';
import cookieParser from 'cookie-parser';
import passport from 'passport';

import env from './config/env.js';
import corsMiddleware from './config/cors.js';
import securityMiddleware from './config/security.js';

import routes from './routes/index.js';
import swaggerDocument from './docs/swagger.js';
import googleAuthController from './controllers/google-auth.controller.js';

import requestLoggerMiddleware from './middleware/requestLogger.middleware.js';
import notFoundMiddleware from './middleware/notFound.middleware.js';
import errorMiddleware from './middleware/error.middleware.js';

const app = express();

app.disable('x-powered-by');

if (env.security?.trustProxy !== undefined) {
  app.set('trust proxy', env.security.trustProxy);
}

corsMiddleware(app);
securityMiddleware(app);

app.use(requestLoggerMiddleware);
app.use(cookieParser());
app.use(passport.initialize());

app.use(
  express.json({
    limit: env.app?.jsonBodyLimit || '2mb',
    strict: true,
  })
);

app.use(
  express.urlencoded({
    extended: true,
    limit: env.app?.urlEncodedBodyLimit || '2mb',
  })
);

app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'API is healthy',
    data: {
      service: env.app?.name || 'job-networking-platform-backend',
      environment: env.nodeEnv || 'development',
      timestamp: new Date().toISOString(),
    },
  });
});

app.get('/api/v1/docs', (req, res) => {
  res.status(200).json({
    success: true,
    data: swaggerDocument,
  });
});

// Root-level Google OAuth routes from ZIP
app.get('/auth/google', (req, res, next) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return res.status(503).json({
      success: false,
      message: 'Google authentication is not configured.',
    });
  }
  return passport.authenticate('google', { scope: ['email', 'profile'] })(req, res, next);
});

app.get(
  '/auth/google/callback',
  (req, res, next) => {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
      return res.redirect('/fail');
    }
    return passport.authenticate('google', {
      session: false,
      failureRedirect: '/fail',
    })(req, res, next);
  },
  googleAuthController.googleCallback
);

app.get('/fail', googleAuthController.fail);

app.use('/api/v1', routes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
