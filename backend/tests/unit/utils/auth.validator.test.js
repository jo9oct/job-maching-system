import { describe, expect, test } from '@jest/globals';

import {
  registerSchema,
  loginSchema,
} from '../../../src/validators/auth.validator.js';

describe('Authentication validators', () => {
  test('should accept valid registration data', () => {
    const { error } = registerSchema.validate({
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      password: 'Password@123',
      role: 'job_seeker',
    });

    expect(error).toBeUndefined();
  });

  test('should reject invalid email', () => {
    const { error } = registerSchema.validate({
      firstName: 'John',
      lastName: 'Doe',
      email: 'invalid-email',
      password: 'Password@123',
      role: 'job_seeker',
    });

    expect(error).toBeDefined();
  });

  test('should reject a weak password when validator requires stronger credentials', () => {
    const { error } = registerSchema.validate({
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      password: '123',
      role: 'job_seeker',
    });

    expect(error).toBeDefined();
  });

  test('should reject privileged roles from public registration', () => {
    const { error } = registerSchema.validate({
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      password: 'Password@123',
      role: 'admin',
    });

    expect(error).toBeDefined();
  });

  test('should accept valid login data', () => {
    const { error } = loginSchema.validate({
      email: 'john@example.com',
      password: 'Password@123',
    });

    expect(error).toBeUndefined();
  });
});