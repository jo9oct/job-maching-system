import { describe, expect, test } from '@jest/globals';
import request from 'supertest';

import app from '../../../src/app.js';

describe('Health endpoint', () => {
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