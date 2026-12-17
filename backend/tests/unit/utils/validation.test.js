import { describe, expect, test } from '@jest/globals';

import {
  isValidObjectId,
  normalizeObjectId,
  normalizeString,
} from '../../../src/utils/validation.js';

describe('Validation utilities', () => {
  test('should recognize a valid MongoDB ObjectId', () => {
    expect(
      isValidObjectId('507f1f77bcf86cd799439011')
    ).toBe(true);
  });

  test('should reject an invalid ObjectId', () => {
    expect(isValidObjectId('invalid-id')).toBe(false);
  });

  test('should normalize a valid ObjectId', () => {
    const value = '507f1f77bcf86cd799439011';

    expect(normalizeObjectId(value)).toBe(value);
  });

  test('should normalize strings', () => {
    expect(normalizeString('  Hello World  ')).toBe('Hello World');
  });

  test('should return an empty string for nullish input', () => {
    expect(normalizeString(null)).toBe('');
    expect(normalizeString(undefined)).toBe('');
  });
});