import { describe, expect, jest, test } from '@jest/globals';

const mockEnv = {
  nodeEnv: 'production',
  jwtSecret: 'a'.repeat(40),
  database: {
    mongodbUri: 'mongodb+srv://db.example.test/app',
  },
  cors: {
    origin: 'https://app.example.test',
    credentials: true,
  },
  chapa: { secretKey: 'configured' },
  cloudinary: {
    cloudName: 'configured',
    apiKey: 'configured',
    apiSecret: 'configured',
  },
  ai: { apiKey: 'configured' },
};

jest.unstable_mockModule('../../../src/config/env.js', () => ({
  default: mockEnv,
}));

const { default: runProductionCheck } = await import('../../../src/utils/productionCheck.js');

describe('production configuration validation', () => {
  test('accepts the configured MongoDB URI from the database settings', () => {
    expect(runProductionCheck()).toEqual(expect.objectContaining({
      environment: 'production',
      production: true,
      passed: true,
    }));
  });
});
