import jwt from 'jsonwebtoken';
import env from '../config/env.js';

const generateToken = (payload, options = {}) => {
  if (!payload || typeof payload !== 'object') {
    throw new TypeError('JWT payload must be an object.');
  }

  const secret = env.JWT_SECRET || env.jwt?.secret;

  if (!secret) {
    throw new Error('JWT_SECRET is not configured.');
  }

  return jwt.sign(payload, secret, {
    expiresIn: options.expiresIn || env.JWT_EXPIRES_IN || env.jwt?.expiresIn || '7d',
    issuer: options.issuer || env.JWT_ISSUER || env.jwt?.issuer || undefined,
    audience: options.audience || env.JWT_AUDIENCE || env.jwt?.audience || undefined,
  });
};

export { generateToken };
export default generateToken;