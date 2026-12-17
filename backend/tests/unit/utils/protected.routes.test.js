import { describe, expect, test } from '@jest/globals';
import request from 'supertest';

import app from '../../../src/app.js';

describe('Protected API routes', () => {
  test('GET /api/v1/auth/me should reject unauthenticated requests', async () => {
    const response = await request(app)
      .get('/api/v1/auth/me');

    expect([401, 403]).toContain(response.status);
    expect(response.body.success).toBe(false);
  });

  test('GET /api/v1/users/me should reject unauthenticated requests', async () => {
    const response = await request(app)
      .get('/api/v1/users/me');

    expect([401, 403]).toContain(response.status);
    expect(response.body.success).toBe(false);
  });

  test('GET /api/v1/recommendations should reject unauthenticated requests', async () => {
    const response = await request(app)
      .get('/api/v1/recommendations');

    expect([401, 403]).toContain(response.status);
    expect(response.body.success).toBe(false);
  });

  test('GET /api/v1/notifications should reject unauthenticated requests', async () => {
    const response = await request(app)
      .get('/api/v1/notifications');

    expect([401, 403]).toContain(response.status);
    expect(response.body.success).toBe(false);
  });
});