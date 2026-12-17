import { describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';

const mockAuthService = {
  register: jest.fn(),
  login: jest.fn(),
  selectAccountRole: jest.fn(),
  getCurrentUser: jest.fn(),
  changePassword: jest.fn(),
  logout: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/services/auth.service.js',
  () => ({
    default: mockAuthService,
  })
);

const { default: app } = await import('../../../src/app.js');

describe('Authentication API', () => {
  test('POST /api/v1/auth/register should validate request data', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({
        firstName: 'John',
        lastName: 'Doe',
        email: 'invalid-email',
        password: '123',
      });

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.body.success).toBe(false);

    expect(mockAuthService.register).not.toHaveBeenCalled();
  });

  test('POST /api/v1/auth/login should validate request data', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'invalid-email',
        password: '',
      });

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.body.success).toBe(false);

    expect(mockAuthService.login).not.toHaveBeenCalled();
  });

  test('POST /api/v1/auth/logout should require authentication', async () => {
    const response = await request(app).post('/api/v1/auth/logout');

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  test('PATCH /api/v1/auth/select-role should require authentication', async () => {
    const response = await request(app)
      .patch('/api/v1/auth/select-role')
      .send({ role: 'employer' });

    expect(response.status).toBe(401);
    expect(mockAuthService.selectAccountRole).not.toHaveBeenCalled();
  });
});