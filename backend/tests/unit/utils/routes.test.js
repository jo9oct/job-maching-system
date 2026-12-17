import { describe, expect, test } from '@jest/globals';
import request from 'supertest';

import app from '../../../src/app.js';

describe('API route integration', () => {
  test('GET /api/v1/docs should return API documentation', async () => {
    const response = await request(app)
      .get('/api/v1/docs')
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data).toBeDefined();
    expect(response.body.data.openapi).toBe('3.0.3');
  });

  test('unknown API route should return 404', async () => {
    const response = await request(app)
      .get('/api/v1/does-not-exist')
      .expect(404);

    expect(response.body.success).toBe(false);
  });
});