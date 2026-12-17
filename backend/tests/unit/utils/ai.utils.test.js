import { describe, expect, test } from '@jest/globals';

import {
  normalizeStringArray,
  normalizeText,
  truncateText,
  clampNumber,
} from '../../../src/ai/ai.utils.js';

describe('AI utility functions', () => {
  test('should normalize string arrays', () => {
    const result = normalizeStringArray([
      ' JavaScript ',
      'React',
      '',
      null,
      'MongoDB',
    ]);

    expect(result).toEqual([
      'JavaScript',
      'React',
      'MongoDB',
    ]);
  });

  test('should normalize text', () => {
    expect(
      normalizeText('  Hello   world  ')
    ).toBe('Hello world');
  });

  test('should truncate long text', () => {
    const result = truncateText('abcdefghij', 5);

    expect(result).toHaveLength(5);
    expect(result).toBe('abcde');
  });

  test('should clamp numbers', () => {
    expect(clampNumber(150, 0, 100)).toBe(100);
    expect(clampNumber(-10, 0, 100)).toBe(0);
    expect(clampNumber(50, 0, 100)).toBe(50);
  });
});