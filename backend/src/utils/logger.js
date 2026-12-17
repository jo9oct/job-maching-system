import env from '../config/env.js';

const sanitizeMetadata = (metadata) => {
  if (!metadata || typeof metadata !== 'object') {
    return metadata;
  }

  const sensitiveKeys = new Set([
    'password',
    'passwordHash',
    'token',
    'accessToken',
    'refreshToken',
    'authorization',
    'cookie',
    'secret',
    'apiKey',
    'clientSecret',
  ]);

  const sanitize = (value) => {
    if (Array.isArray(value)) {
      return value.map(sanitize);
    }

    if (
      value &&
      typeof value === 'object' &&
      !(value instanceof Date)
    ) {
      return Object.fromEntries(
        Object.entries(value).map(([key, nestedValue]) => [
          key,
          sensitiveKeys.has(key.toLowerCase())
            ? '[REDACTED]'
            : sanitize(nestedValue),
        ]),
      );
    }

    return value;
  };

  return sanitize(metadata);
};

const writeLog = (level, message, metadata = undefined) => {
  const timestamp = new Date().toISOString();

  const entry = {
    timestamp,
    level,
    message,
  };

  if (metadata !== undefined) {
    entry.metadata = sanitizeMetadata(metadata);
  }

  const output = JSON.stringify(entry);

  if (level === 'error') {
    console.error(output);
    return;
  }

  if (level === 'warn') {
    console.warn(output);
    return;
  }

  console.log(output);
};

export const logger = {
  debug(message, metadata) {
    if (env.nodeEnv !== 'production') {
      writeLog('debug', message, metadata);
    }
  },

  info(message, metadata) {
    writeLog('info', message, metadata);
  },

  warn(message, metadata) {
    writeLog('warn', message, metadata);
  },

  error(message, metadata) {
    writeLog('error', message, metadata);
  },
};

export default logger;