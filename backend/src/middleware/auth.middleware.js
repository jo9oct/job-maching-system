import jwt from 'jsonwebtoken';
import userRepository from '../repositories/user.repository.js';

const getTokenCandidates = (req) => {
  const authHeader = req.headers?.authorization;
  const bearerToken =
    typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : null;
  return [...new Set([
    bearerToken,
    req.cookies?.refreshToken,
    req.cookies?.token,
    req.headers?.['x-access-token'],
    req.query?.token,
  ].filter((token) => typeof token === 'string' && token.length > 0))];
};

export const extractToken = (req) => getTokenCandidates(req)[0] || null;

const verifyToken = (token) => {
  const secretKey =
    process.env.Refresh_Secret_Key ||
    process.env.JWT_SECRET ||
    'replace_with_a_long_random_secret';

  try {
    return jwt.verify(token, secretKey);
  } catch (verifyErr) {
    if (
      process.env.JWT_SECRET &&
      process.env.JWT_SECRET !== secretKey
    ) {
      return jwt.verify(token, process.env.JWT_SECRET);
    }
    throw verifyErr;
  }
};

const resolveAuthenticatedUser = async (req) => {
  const tokens = getTokenCandidates(req);
  let revoked = false;
  let selectedUserId = null;

  for (const token of tokens) {
    let decoded;
    try {
      decoded = verifyToken(token);
    } catch {
      continue;
    }

    const userId = decoded.userID || decoded.sub || decoded.id;
    if (!userId) continue;

    const candidateUserId = userId.toString();
    if (selectedUserId && selectedUserId !== candidateUserId) continue;
    selectedUserId = candidateUserId;

    const user = await userRepository.findById(userId);
    if (!user) continue;

    const tokenVersion = Number.isInteger(decoded.tokenVersion)
      ? decoded.tokenVersion
      : 0;
    const currentTokenVersion = Number.isInteger(user.tokenVersion)
      ? user.tokenVersion
      : 0;

    if (tokenVersion !== currentTokenVersion) {
      revoked = true;
      continue;
    }

    return { user, token, revoked: false };
  }

  return { user: null, token: null, revoked };
};

export const isAuthenticated = async (req, res, next) => {
  try {
    const tokenCandidates = getTokenCandidates(req);

    if (tokenCandidates.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized - no token provided',
      });
    }

    const { user, token, revoked } = await resolveAuthenticatedUser(req);
    if (!user && revoked) {
      if (typeof res.clearCookie === 'function') {
        res.clearCookie('token');
        res.clearCookie('refreshToken');
      }
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please sign in again.',
        code: 'SESSION_REVOKED',
      });
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token',
      });
    }

    if (user.status === 'suspended' || user.status === 'disabled') {
      return res.status(403).json({
        success: false,
        message: 'Account is suspended or disabled.',
      });
    }

    if (!user.emailVerified) {
      return res.status(403).json({
        success: false,
        message: 'Please verify your email before accessing your account.',
        code: 'EMAIL_NOT_VERIFIED',
      });
    }

    req.user = user;
    req.auth = {
      userId: user._id.toString(),
      role: user.role,
      roles: Array.isArray(user.roles) && user.roles.length > 0
        ? user.roles
        : [user.role],
      permissions: user.permissions || [],
      token,
    };

    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token',
    });
  }
};

export const optionalAuth = async (req, res, next) => {
  try {
    if (getTokenCandidates(req).length === 0) {
      return next();
    }
    const { user } = await resolveAuthenticatedUser(req);
    if (user) {
      req.user = user;
      req.auth = {
        userId: user._id.toString(),
        role: user.role,
        roles: Array.isArray(user.roles) && user.roles.length > 0
          ? user.roles
          : [user.role],
        permissions: user.permissions || [],
      };
    }
  } catch (_) {}
  next();
};

export default isAuthenticated;
