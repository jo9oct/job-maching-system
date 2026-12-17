import { describe, expect, test } from '@jest/globals';

import {
  employerProfileSchema,
  updateUserSchema,
} from '../../../src/validators/user.validator.js';

describe('Employer profile validation', () => {
  test('accepts a company cover image URL', () => {
    const { error, value } = employerProfileSchema.validate({
      companyCoverImage: ' https://cdn.example.com/company-cover.jpg ',
    });

    expect(error).toBeUndefined();
    expect(value.companyCoverImage).toBe('https://cdn.example.com/company-cover.jpg');
  });

  test('rejects a company cover image URL longer than 1000 characters', () => {
    const { error } = employerProfileSchema.validate({
      companyCoverImage: 'a'.repeat(1001),
    });

    expect(error).toBeDefined();
  });
});

describe('Advertisement preference validation', () => {
  test('accepts a boolean ad visibility preference', () => {
    const { error, value } = updateUserSchema.validate({
      advertisementPreferences: { showAds: false },
    });

    expect(error).toBeUndefined();
    expect(value.advertisementPreferences.showAds).toBe(false);
  });

  test('rejects unsupported advertisement preference fields', () => {
    const { error } = updateUserSchema.validate({
      advertisementPreferences: { showAds: false, hideAllPromotions: true },
    });

    expect(error).toBeDefined();
  });
});
