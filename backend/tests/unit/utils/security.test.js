import { describe, expect, test } from '@jest/globals';
import request from 'supertest';

import app from '../../../src/app.js';

describe('Security middleware integration', () => {
  test('should not expose Express framework information', async () => {
    const response = await request(app)
      .get('/health')
      .expect(200);

    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  test('should return JSON for API errors', async () => {
    const response = await request(app)
      .get('/api/v1/unknown-resource');

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(/json/);
    expect(response.body.success).toBe(false);
  });
});