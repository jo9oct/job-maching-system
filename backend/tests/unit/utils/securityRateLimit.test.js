import express from 'express';
import { describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';

const mockEnv = {
  nodeEnv: 'production',
  rateLimit: {
    windowMs: 60_000,
    max: 1,
  },
};

jest.unstable_mockModule('../../../src/config/env.js', () => ({
  default: mockEnv,
}));

const { default: securityMiddleware } = await import('../../../src/config/security.js');

describe('global API rate limiting', () => {
  test('does not count health checks against the request limit', async () => {
    const app = express();
    securityMiddleware(app);
    app.get('/health', (req, res) => res.sendStatus(200));
    app.get('/api/test', (req, res) => res.sendStatus(200));

    await request(app).get('/health').expect(200);
    await request(app).get('/health').expect(200);
    await request(app).get('/api/test').expect(200);
    await request(app).get('/api/test').expect(429);
  });
});
