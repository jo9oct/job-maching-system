import { describe, expect, test } from '@jest/globals';
import request from 'supertest';

import app from '../../../src/app.js';

describe('OpenAPI documentation integration', () => {
  test('should expose authentication documentation', async () => {
    const response = await request(app)
      .get('/api/v1/docs')
      .expect(200);

    const document = response.body.data;

    expect(document.paths['/auth/register']).toBeDefined();
    expect(document.paths['/auth/login']).toBeDefined();
    expect(document.paths['/auth/me']).toBeDefined();
  });

  test('should expose job and application documentation', async () => {
    const response = await request(app)
      .get('/api/v1/docs')
      .expect(200);

    const document = response.body.data;

    expect(document.paths['/jobs']).toBeDefined();
    expect(document.paths['/applications']).toBeDefined();
  });

  test('should define JWT bearer authentication', async () => {
    const response = await request(app)
      .get('/api/v1/docs')
      .expect(200);

    const document = response.body.data;

    expect(
      document.components.securitySchemes.bearerAuth
    ).toEqual({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
    });
  });
});