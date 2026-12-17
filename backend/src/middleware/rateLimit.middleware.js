import rateLimit from 'express-rate-limit';
import env from '../config/env.js';

const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 100,
  message = 'Too many requests. Please try again later.',
} = {}) =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,

    handler: (req, res) => {
      res.status(429).json({
        success: false,
        message,
      });
    },
  });

const isDev = env.nodeEnv !== 'production';

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 1000 : 15,
  message: 'Too many authentication attempts. Please try again later.',
});

export const passwordRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 1000 : 10,
  message: 'Too many password requests. Please try again later.',
});

export const aiRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: isDev ? 1000 : 30,
  message: 'AI request limit reached. Please try again later.',
});

export const paymentRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 1000 : 30,
  message: 'Too many payment requests. Please try again later.',
});

export const contactRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 20 : 5,
  message: 'Too many contact messages. Please try again later.',
});

export const feedbackRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 20 : 5,
  message: 'Too many feedback submissions. Please try again later.',
});

export default createRateLimiter;