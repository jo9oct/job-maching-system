import jwt from 'jsonwebtoken';
import env from '../config/env.js';

export const generateTokenAndSetCookie = (res, userID, tokenVersion = 0) => {
  const secretKey = env.jwt.refreshSecret;

  const refreshToken = jwt.sign(
    {
      userID,
      sub: String(userID),
      id: String(userID),
      tokenVersion,
    },
    secretKey,
    {
      expiresIn: '7d',
    }
  );

  if (res && typeof res.cookie === 'function') {
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: env.nodeEnv === 'production',
      sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.cookie('token', refreshToken, {
      httpOnly: true,
      secure: env.nodeEnv === 'production',
      sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  return refreshToken;
};

export default generateTokenAndSetCookie;
