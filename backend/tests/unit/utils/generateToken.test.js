import { describe, expect, test } from '@jest/globals';
import jwt from 'jsonwebtoken';

import { generateToken } from '../../../src/utils/generateToken.js';

describe('Token generation utility', () => {
  test('should generate a valid JWT', () => {
    const token = generateToken({
      id: '507f1f77bcf86cd799439011',
      role: 'job_seeker',
    });

    expect(typeof token).toBe('string');
    expect(token.split('.')).toHaveLength(3);

    const decoded = jwt.decode(token);

    expect(decoded).toBeDefined();
    expect(decoded.id).toBe('507f1f77bcf86cd799439011');
    expect(decoded.role).toBe('job_seeker');
  });
});