import { describe, expect, jest, test } from '@jest/globals';
import jwt from 'jsonwebtoken';

import env from '../../../src/config/env.js';
import { generateTokenAndSetCookie } from '../../../src/utils/token.utils.js';

describe('Refresh token utility', () => {
  test('signs and sets the refresh token using configured environment values', () => {
    const response = { cookie: jest.fn() };
    const userId = '507f1f77bcf86cd799439011';

    const token = generateTokenAndSetCookie(response, userId, 2);
    const payload = jwt.verify(token, env.jwt.refreshSecret);

    expect(payload).toMatchObject({
      userID: userId,
      sub: userId,
      id: userId,
      tokenVersion: 2,
    });
    expect(response.cookie).toHaveBeenCalledWith(
      'refreshToken',
      token,
      expect.objectContaining({ httpOnly: true })
    );
    expect(response.cookie).toHaveBeenCalledWith(
      'token',
      token,
      expect.objectContaining({ httpOnly: true })
    );
  });
});
