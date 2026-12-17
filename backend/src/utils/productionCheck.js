import env from '../config/env.js';

const requiredProductionValues = [
  {
    key: 'NODE_ENV',
    value: env.nodeEnv,
  },
  {
    key: 'JWT_SECRET',
    value: env.jwtSecret,
  },
  {
    key: 'MONGODB_URI',
    value: env.database?.mongodbUri,
  },
];

const validateSecret = (name, value, minimumLength = 32) => {
  if (!value) {
    return `${name} is missing.`;
  }

  if (String(value).length < minimumLength) {
    return `${name} must contain at least ${minimumLength} characters.`;
  }

  return null;
};

const runProductionCheck = () => {
  const isProduction =
    String(env.nodeEnv).toLowerCase() === 'production';

  if (!isProduction) {
    return {
      environment: env.nodeEnv || 'development',
      production: false,
      passed: true,
      warnings: [
        'Production validation was skipped because NODE_ENV is not production.',
      ],
    };
  }

  const errors = [];
  const warnings = [];

  for (const item of requiredProductionValues) {
    if (!item.value) {
      errors.push(`${item.key} is required in production.`);
    }
  }

  const jwtSecretError = validateSecret(
    'JWT_SECRET',
    env.jwtSecret
  );

  if (jwtSecretError) {
    errors.push(jwtSecretError);
  }

  if (
    env.jwtRefreshSecret &&
    String(env.jwtRefreshSecret).length < 32
  ) {
    errors.push(
      'JWT_REFRESH_SECRET must contain at least 32 characters.'
    );
  }

  if (
    env.cors?.origin === '*' &&
    env.cors?.credentials === true
  ) {
    errors.push(
      'Wildcard CORS cannot be used with credentialed requests in production.'
    );
  }

  if (!env.chapa?.secretKey) {
    warnings.push(
      'CHAPA_SECRET_KEY is not configured.'
    );
  }

  if (
    !env.cloudinary?.cloudName ||
    !env.cloudinary?.apiKey ||
    !env.cloudinary?.apiSecret
  ) {
    warnings.push(
      'Cloudinary configuration is incomplete.'
    );
  }

  if (!env.ai?.apiKey) {
    warnings.push(
      'AI provider API key is not configured.'
    );
  }

  if (errors.length > 0) {
    const error = new Error(
      `Production configuration validation failed: ${errors.join(
        ' '
      )}`
    );

    error.statusCode = 500;
    error.isOperational = false;

    throw error;
  }

  return {
    environment: env.nodeEnv,
    production: true,
    passed: true,
    warnings,
  };
};

export default runProductionCheck;