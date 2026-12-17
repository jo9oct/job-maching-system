import { describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';

const mockUserRepository = {
  findByEmail: jest.fn(),
  findByEmailWithPassword: jest.fn(),
  findByVerificationToken: jest.fn(),
  findByResetToken: jest.fn(),
  findById: jest.fn(),
  findByIdWithPassword: jest.fn(),
  create: jest.fn(),
  updateById: jest.fn(),
  deleteById: jest.fn(),
};

const mockPlatformSettingsService = {
  getRegistrationOpen: jest.fn().mockResolvedValue(true),
  getEmailVerificationRequired: jest.fn().mockResolvedValue(false),
};

jest.unstable_mockModule(
  '../../src/repositories/user.repository.js',
  () => ({
    default: mockUserRepository,
  })
);

jest.unstable_mockModule(
  '../../src/services/platformSettings.service.js',
  () => ({
    default: mockPlatformSettingsService,
  })
);

const { default: app } = await import('../../src/app.js');

describe('Comprehensive Auth Integration Tests', () => {
  test('POST /api/v1/auth/register should register user with existing input fields', async () => {
    mockUserRepository.findByEmail.mockResolvedValue(null);
    mockUserRepository.create.mockImplementation(async (userData) => ({
      _id: '507f1f77bcf86cd799439011',
      ...userData,
      toObject: () => ({ ...userData, _id: '507f1f77bcf86cd799439011' }),
    }));

    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'jane.unique@example.com',
        password: 'Password@123',
        role: 'job_seeker',
        phone: '+1234567890',
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.user).toBeDefined();
    expect(response.body.user.email).toBe('jane.unique@example.com');
  });

  test('POST /api/v1/auth/verify should verify email with code', async () => {
    mockUserRepository.findByVerificationToken.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      email: 'jane.unique@example.com',
      firstName: 'Jane',
      userName: 'jane123',
    });
    mockUserRepository.updateById.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      email: 'jane.unique@example.com',
      firstName: 'Jane',
      userName: 'jane123',
      status: 'active',
      emailVerified: true,
      toObject: () => ({
        _id: '507f1f77bcf86cd799439011',
        email: 'jane.unique@example.com',
        status: 'active',
      }),
    });

    const response = await request(app)
      .post('/api/v1/auth/verify')
      .send({
        verificationToken: '123456',
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toContain('Email verified successfully');
  });

  test('POST /api/v1/auth/forget-password should send reset token', async () => {
    mockUserRepository.findByEmail.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      email: 'jane.unique@example.com',
      firstName: 'Jane',
      userName: 'jane123',
    });
    mockUserRepository.updateById.mockResolvedValue({});

    const response = await request(app)
      .post('/api/v1/auth/forget-password')
      .send({
        email: 'jane.unique@example.com',
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toContain('Password reset link sent');
  });

  test('POST /api/v1/auth/reset-password/:token should reset password', async () => {
    mockUserRepository.findByResetToken.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      email: 'jane.unique@example.com',
      firstName: 'Jane',
    });
    mockUserRepository.updateById.mockResolvedValue({});

    const response = await request(app)
      .post('/api/v1/auth/reset-password/sample-reset-token-123')
      .send({
        password: 'NewStrongPassword@123',
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toContain('Password reset successfully');
  });

  test('POST /api/v1/auth/resend-verification-code should work with email', async () => {
    mockUserRepository.findByEmail.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      email: 'jane.unique@example.com',
      firstName: 'Jane',
      emailVerified: false,
    });
    mockUserRepository.updateById.mockResolvedValue({});

    const response = await request(app)
      .post('/api/v1/auth/resend-verification-code')
      .send({
        email: 'jane.unique@example.com',
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toContain('Verification email resent');
  });
});
