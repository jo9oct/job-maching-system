import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const mockUserRepository = {
  findByEmailWithPassword: jest.fn(),
  findByEmail: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  updateById: jest.fn(),
};

const mockPlatformSettingsService = {
  getRegistrationOpen: jest.fn(),
  getEmailVerificationRequired: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/repositories/user.repository.js',
  () => ({
    default: mockUserRepository,
  })
);

jest.unstable_mockModule(
  '../../../src/services/platformSettings.service.js',
  () => ({
    default: mockPlatformSettingsService,
  })
);

const { default: authService } = await import(
  '../../../src/services/auth.service.js'
);

describe('Authentication service', () => {
  beforeEach(() => {
    mockPlatformSettingsService.getRegistrationOpen.mockResolvedValue(true);
    mockPlatformSettingsService.getEmailVerificationRequired.mockResolvedValue(true);
  });

  test('should preserve and return every assigned role when logging in', async () => {
    const user = {
      _id: '507f1f77bcf86cd799439011',
      email: 'dual@example.com',
      passwordHash: await bcrypt.hash('Password@123', 4),
      role: 'employer',
      roles: ['job_seeker', 'employer'],
      tokenVersion: 3,
      sessionToken: 'legacy-session-token',
      status: 'active',
      emailVerified: true,
    };
    mockUserRepository.findByEmailWithPassword.mockResolvedValue(user);
    mockUserRepository.updateById.mockResolvedValue(user);

    const result = await authService.login({
      email: 'dual@example.com',
      password: 'Password@123',
    });

    expect(result.user.role).toBe('employer');
    expect(result.user.roles).toEqual(['job_seeker', 'employer']);
    expect(result.user.sessionToken).toBeUndefined();
    expect(result.token).toBeDefined();
    expect(jwt.decode(result.token).tokenVersion).toBe(3);
    expect(mockUserRepository.updateById).toHaveBeenCalledWith(
      user._id,
      expect.not.objectContaining({ sessionToken: expect.anything() }),
    );
  });

  test('should reject login when user does not exist', async () => {
    mockUserRepository.findByEmailWithPassword.mockResolvedValue(null);

    await expect(
      authService.login({
        email: 'missing@example.com',
        password: 'Password@123',
      })
    ).rejects.toThrow();
  });

  test('should register a new user successfully with passwordHash', async () => {
    mockUserRepository.findByEmail.mockResolvedValue(null);
    mockUserRepository.create.mockImplementation(async (userData) => ({
      _id: '507f1f77bcf86cd799439011',
      ...userData,
      toObject: () => ({ ...userData, _id: '507f1f77bcf86cd799439011' }),
    }));

    const result = await authService.register({
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane.doe@example.com',
      password: 'Password@123',
      role: 'job_seeker',
    });

    expect(result).toBeDefined();
    expect(result.token).toBeUndefined();
    expect(result.user).toBeDefined();
    expect(result.user.email).toBe('jane.doe@example.com');
    expect(result.user.passwordHash).toBeUndefined();
    expect(mockUserRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'jane.doe@example.com',
        passwordHash: expect.any(String),
        role: 'job_seeker',
        roles: ['job_seeker'],
        verificationTokenExpiresAt: expect.any(Date),
      })
    );
    const { verificationTokenExpiresAt } = mockUserRepository.create.mock.calls[0][0];
    expect(verificationTokenExpiresAt.getTime()).toBeGreaterThan(Date.now() + 59 * 60 * 1000);
    expect(verificationTokenExpiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 60 * 60 * 1000);
  });

  test('should reject new registrations when the platform closes signups', async () => {
    mockPlatformSettingsService.getRegistrationOpen.mockResolvedValue(false);

    await expect(authService.register({
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane.doe@example.com',
      password: 'Password@123',
      role: 'job_seeker',
    })).rejects.toMatchObject({
      code: 'REGISTRATION_CLOSED',
      statusCode: 403,
    });
    expect(mockUserRepository.create).not.toHaveBeenCalled();
  });

  test('allows registration and signs in immediately when email verification is disabled', async () => {
    mockPlatformSettingsService.getEmailVerificationRequired.mockResolvedValue(false);
    mockUserRepository.findByEmail.mockResolvedValue(null);
    mockUserRepository.create.mockImplementation(async (userData) => ({
      _id: '507f1f77bcf86cd799439011',
      ...userData,
      toObject: () => ({ ...userData, _id: '507f1f77bcf86cd799439011' }),
    }));

    const result = await authService.register({
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane.doe@example.com',
      password: 'Password@123',
      role: 'job_seeker',
    });

    expect(result.requiresEmailVerification).toBe(false);
    expect(result.token).toEqual(expect.any(String));
    expect(mockUserRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        emailVerified: true,
        verificationToken: undefined,
      }),
    );
  });

  test('should require authentication instead of adding a role during duplicate registration', async () => {
    mockUserRepository.create.mockClear();
    mockUserRepository.findByEmail.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      role: 'job_seeker',
    });

    await expect(authService.register({
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane.doe@example.com',
      password: 'Password@123',
      role: 'employer',
    })).rejects.toMatchObject({
      code: 'ACCOUNT_EXISTS_AUTH_REQUIRED',
      statusCode: 400,
    });
    expect(mockUserRepository.create).not.toHaveBeenCalled();
  });

  test('should add a missing workspace without replacing assigned roles', async () => {
    mockUserRepository.updateById.mockClear();
    mockUserRepository.findById.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      role: 'job_seeker',
      roles: ['job_seeker'],
    });
    mockUserRepository.updateById.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      role: 'employer',
      roles: ['job_seeker', 'employer'],
      toObject() {
        return {
          _id: this._id,
          role: this.role,
          roles: this.roles,
        };
      },
    });

    const result = await authService.selectAccountRole(
      '507f1f77bcf86cd799439011',
      'employer'
    );

    expect(result.user.roles).toEqual(['job_seeker', 'employer']);
    expect(result.user.role).toBe('employer');
    expect(mockUserRepository.updateById).toHaveBeenCalledWith(
      '507f1f77bcf86cd799439011',
      {
        $addToSet: {
          roles: { $each: ['job_seeker', 'employer'] },
        },
        $set: { role: 'employer', roleSelected: true },
      }
    );
  });

  test('should not duplicate an already assigned workspace', async () => {
    mockUserRepository.updateById.mockClear();
    mockUserRepository.findById.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      role: 'employer',
      roles: ['job_seeker', 'employer'],
    });
    mockUserRepository.updateById.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      role: 'employer',
      roles: ['job_seeker', 'employer'],
      toObject() {
        return { role: this.role, roles: this.roles };
      },
    });

    const result = await authService.selectAccountRole(
      '507f1f77bcf86cd799439011',
      'employer'
    );

    expect(result.user.roles).toEqual(['job_seeker', 'employer']);
    expect(mockUserRepository.updateById.mock.calls[0][1].$addToSet.roles.$each)
      .toEqual(['job_seeker', 'employer']);
  });

  test('should not let an administrative account add a workspace', async () => {
    mockUserRepository.findById.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      role: 'admin',
      roles: ['admin'],
    });

    await expect(authService.selectAccountRole(
      '507f1f77bcf86cd799439011',
      'employer'
    )).rejects.toMatchObject({ statusCode: 403 });
    expect(mockUserRepository.updateById).not.toHaveBeenCalled();
  });

  test('should set registration verification codes to expire in one hour', async () => {
    mockUserRepository.findByEmail.mockResolvedValue(null);
    mockUserRepository.create.mockImplementation(async (userData) => ({
      _id: '507f1f77bcf86cd799439011',
      ...userData,
      toObject: () => ({ ...userData, _id: '507f1f77bcf86cd799439011' }),
    }));

    await authService.register({
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane.doe@example.com',
      password: 'Password@123',
    });

    const { verificationTokenExpiresAt } = mockUserRepository.create.mock.calls[0][0];
    expect(verificationTokenExpiresAt.getTime()).toBeGreaterThan(Date.now() + 59 * 60 * 1000);
    expect(verificationTokenExpiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 60 * 60 * 1000);
  });

  test('should set resent verification codes to expire in one hour', async () => {
    mockUserRepository.findByEmail.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      email: 'jane.doe@example.com',
      firstName: 'Jane',
      lastName: 'Doe',
      emailVerified: false,
    });
    mockUserRepository.updateById.mockResolvedValue({});

    await authService.resendVerificationEmail(null, 'jane.doe@example.com');

    const [, updates] = mockUserRepository.updateById.mock.calls[0];
    expect(updates.verificationTokenExpiresAt.getTime()).toBeGreaterThan(Date.now() + 59 * 60 * 1000);
    expect(updates.verificationTokenExpiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 60 * 60 * 1000);
  });

  test('should set password reset links to expire in one hour', async () => {
    mockUserRepository.findByEmail.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      email: 'jane.doe@example.com',
      firstName: 'Jane',
      userName: 'jane123',
    });
    mockUserRepository.updateById.mockResolvedValue({});

    await authService.forgotPassword('jane.doe@example.com');

    const [, updates] = mockUserRepository.updateById.mock.calls[0];
    expect(updates.resetpasswordExpiresAt.getTime()).toBeGreaterThan(Date.now() + 59 * 60 * 1000);
    expect(updates.resetpasswordExpiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 60 * 60 * 1000);
  });

  test('should revoke tokens on logout by incrementing tokenVersion', async () => {
    mockUserRepository.updateById.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011',
      tokenVersion: 1,
    });

    const result = await authService.logout('507f1f77bcf86cd799439011');

    expect(result).toEqual({ message: 'Logout successful.' });
    expect(mockUserRepository.updateById).toHaveBeenCalledWith(
      '507f1f77bcf86cd799439011',
      { $inc: { tokenVersion: 1 } }
    );
  });
});