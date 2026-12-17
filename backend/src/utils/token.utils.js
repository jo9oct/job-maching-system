import jwt from 'jsonwebtoken';

export const generateTokenAndSetCookie = (res, userID, tokenVersion = 0) => {
  const secretKey =
    process.env.Refresh_Secret_Key ||
    process.env.JWT_SECRET ||
    'replace_with_a_long_random_secret';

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
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.cookie('token', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  return refreshToken;
};

export default generateTokenAndSetCookie;
