import { describe, expect, test } from '@jest/globals';

import { hashPassword } from '../../../src/utils/hashPassword.js';
import { comparePassword } from '../../../src/utils/comparePassword.js';

describe('Password hashing utilities', () => {
  test('should hash a password', async () => {
    const password = 'Password@123';

    const hashedPassword = await hashPassword(password);

    expect(hashedPassword).toBeDefined();
    expect(hashedPassword).not.toBe(password);
    expect(hashedPassword.length).toBeGreaterThan(20);
  });

  test('should successfully compare a correct password', async () => {
    const password = 'Password@123';

    const hashedPassword = await hashPassword(password);

    const result = await comparePassword(password, hashedPassword);

    expect(result).toBe(true);
  });

  test('should reject an incorrect password', async () => {
    const password = 'Password@123';

    const hashedPassword = await hashPassword(password);

    const result = await comparePassword(
      'WrongPassword@123',
      hashedPassword
    );

    expect(result).toBe(false);
  });
});