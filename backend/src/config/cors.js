import cors from 'cors';

import env from './env.js';

const parseOrigins = () => {
  const list = [];
  const configured = env.cors?.origin || process.env.CORS_ORIGIN;
  if (configured) {
    if (Array.isArray(configured)) {
      list.push(...configured);
    } else {
      list.push(...String(configured).split(','));
    }
  }

  if (process.env.CLIENT_URL) list.push(process.env.CLIENT_URL);
  if (process.env.FRONT_END_BASE_URL) list.push(process.env.FRONT_END_BASE_URL);

  return list
    .map((origin) => String(origin).trim().replace(/\/$/, ''))
    .filter(Boolean);
};

// Check if an origin is a local dev address (localhost, 127.0.0.1, [::1], 192.168.x.x, 10.x.x.x, etc.)
const isLocalOrLanOrigin = (origin) => {
  try {
    const url = new URL(origin);
    const hostname = url.hostname;
    return (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname === '[::1]' ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('10.') ||
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname)
    );
  } catch {
    return false;
  }
};

const corsMiddleware = (app) => {
  const allowedOrigins = parseOrigins();
  const isDev = (env.nodeEnv || process.env.NODE_ENV) !== 'production';

  const corsOptions = {
    origin(origin, callback) {
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
      if (!origin) {
        return callback(null, true);
      }

      const cleanOrigin = origin.replace(/\/$/, '');

      // In development mode, permit all localhost / local network / dev connections
      if (isDev) {
        return callback(null, true);
      }

      if (allowedOrigins.includes('*') || allowedOrigins.includes(cleanOrigin)) {
        return callback(null, true);
      }

      if (isLocalOrLanOrigin(cleanOrigin)) {
        return callback(null, true);
      }

      // Disallow non-matching origins cleanly without throwing a 500 error
      return callback(null, false);
    },

    credentials: true,

    methods: [
      'GET',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
      'OPTIONS',
    ],

    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'X-Request-ID',
      'Accept',
      'Origin',
    ],

    exposedHeaders: [
      'X-Request-ID',
      'RateLimit-Limit',
      'RateLimit-Remaining',
      'RateLimit-Reset',
    ],

    optionsSuccessStatus: 204,
  };

  app.use(cors(corsOptions));
};

export default corsMiddleware;
