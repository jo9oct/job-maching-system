import { describe, expect, test } from '@jest/globals';
import request from 'supertest';

import app from '../../../src/app.js';

describe('Health endpoint', () => {
  test('HEAD / should support root-path platform health checks', async () => {
    await request(app)
      .head('/')
      .expect('Content-Type', /json/)
      .expect(200);
  });

  test('GET /api/v1/health should return the API v1 health response', async () => {
    const response = await request(app)
      .get('/api/v1/health')
      .expect('Content-Type', /json/)
      .expect(200);

    expect(response.body).toEqual({
      success: true,
      message: 'Backend is healthy',
      timestamp: expect.any(String),
    });
    expect(new Date(response.body.timestamp).toISOString()).toBe(
      response.body.timestamp
    );
  });

  test('GET /health should return a healthy response', async () => {
    const response = await request(app)
      .get('/health')
      .expect('Content-Type', /json/)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('API is healthy');
    expect(response.body.data).toBeDefined();
    expect(response.body.data.timestamp).toBeDefined();
  });
});