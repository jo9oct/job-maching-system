import { describe, expect, test } from '@jest/globals';

import {
  getPagination,
  buildPaginationMeta,
} from '../../../src/utils/pagination.js';

describe('Pagination utilities', () => {
  test('should create pagination values from valid input', () => {
    const result = getPagination({
      page: 2,
      limit: 10,
    });

    expect(result).toEqual({
      page: 2,
      limit: 10,
      skip: 10,
    });
  });

  test('should use safe defaults', () => {
    const result = getPagination({});

    expect(result.page).toBeGreaterThanOrEqual(1);
    expect(result.limit).toBeGreaterThan(0);
    expect(result.skip).toBe(0);
  });

  test('should build pagination metadata', () => {
    const result = buildPaginationMeta({
      page: 2,
      limit: 10,
      total: 35,
    });

    expect(result).toEqual({
      page: 2,
      limit: 10,
      total: 35,
      totalPages: 4,
      hasNextPage: true,
      hasPreviousPage: true,
    });
  });
});