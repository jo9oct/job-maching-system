import { describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockUserId = '507f1f77bcf86cd799439011';

const mockUser = {
  _id: mockUserId,
  firstName: 'Test',
  lastName: 'User',
  email: 'test@example.com',
  role: 'job_seeker',
  status: 'active',
  emailVerified: true,
  tokenVersion: 0,
};

const mockUserRepository = {
  findById: jest.fn(),
  updateById: jest.fn(),
};

const mockJobSeekerProfileRepository = {
  findByUserId: jest.fn(),
  createOrUpdate: jest.fn(),
  deleteByUserId: jest.fn(),
};

const mockEmployerProfileRepository = {
  findByUserId: jest.fn(),
  createOrUpdate: jest.fn(),
  deleteByUserId: jest.fn(),
};

const mockProfileViewRepository = {
  recordUnique: jest.fn(),
  countByProfile: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/repositories/profileView.repository.js',
  () => ({ default: mockProfileViewRepository })
);

jest.unstable_mockModule(
  '../../../src/repositories/user.repository.js',
  () => ({ default: mockUserRepository })
);

jest.unstable_mockModule(
  '../../../src/repositories/jobSeekerProfile.repository.js',
  () => ({ default: mockJobSeekerProfileRepository })
);

jest.unstable_mockModule(
  '../../../src/repositories/employerProfile.repository.js',
  () => ({ default: mockEmployerProfileRepository })
);

const { default: app } = await import('../../../src/app.js');
const { default: env } = await import('../../../src/config/env.js');

const authToken = jwt.sign(
  {
    sub: mockUserId,
    role: 'job_seeker',
    tokenVersion: 0,
  },
  env.JWT_SECRET || 'testjwtsecretstring1234567890123456',
  {
    issuer: env.JWT_ISSUER || undefined,
    audience: env.JWT_AUDIENCE || undefined,
  }
);

describe('User API Routes', () => {
  beforeEach(() => {
    mockUserRepository.findById.mockResolvedValue(mockUser);
    mockProfileViewRepository.countByProfile.mockResolvedValue(0);
    mockProfileViewRepository.recordUnique.mockResolvedValue(true);
  });

  test('GET /api/v1/users/me should return user profile data with 200', async () => {
    mockJobSeekerProfileRepository.findByUserId.mockResolvedValue({
      headline: 'Software Engineer',
      skills: ['Node.js'],
    });

    const response = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${authToken}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('Profile retrieved successfully.');
    expect(response.body.data).toBeDefined();
    expect(response.body.data.user.email).toBe('test@example.com');
    expect(response.body.data.user.profileViews).toBe(0);
    expect(response.body.data.profile.headline).toBe('Software Engineer');
  });

  test('GET /api/v1/users/me/profile-views should return the current view count', async () => {
    mockProfileViewRepository.countByProfile.mockResolvedValue(3);

    const response = await request(app)
      .get('/api/v1/users/me/profile-views')
      .set('Authorization', `Bearer ${authToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.profileViews).toBe(3);
  });

  test('PATCH /api/v1/users/me should update user info with 200', async () => {
    mockUserRepository.updateById.mockResolvedValue({
      ...mockUser,
      firstName: 'Updated',
    });

    const response = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        firstName: 'Updated',
        bio: 'Updated bio',
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('User updated successfully.');
    expect(response.body.data.user.firstName).toBe('Updated');
  });

  test('PATCH /api/v1/users/me should save followed companies', async () => {
    const followedCompanies = ['Acme Studios', 'Vertex Cloud'];
    mockUserRepository.updateById.mockResolvedValue({
      ...mockUser,
      followedCompanies,
    });

    const response = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ followedCompanies });

    expect(response.status).toBe(200);
    expect(response.body.data.user.followedCompanies).toEqual(followedCompanies);
    expect(mockUserRepository.updateById).toHaveBeenCalledWith(
      mockUserId,
      { followedCompanies },
    );
  });

  test('PATCH /api/v1/users/me should persist job recommendation notification preference', async () => {
    const notificationPreferences = { jobRecommendations: false };
    mockUserRepository.updateById.mockResolvedValue({
      ...mockUser,
      notificationPreferences,
    });

    const response = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ notificationPreferences });

    expect(response.status).toBe(200);
    expect(response.body.data.user.notificationPreferences).toEqual(notificationPreferences);
    expect(mockUserRepository.updateById).toHaveBeenCalledWith(
      mockUserId,
      { notificationPreferences },
    );
  });

  test('PATCH /api/v1/users/me/job-seeker-profile should update job seeker profile with 200', async () => {
    mockJobSeekerProfileRepository.createOrUpdate.mockResolvedValue({
      headline: 'Senior Backend Engineer',
      skills: ['Node.js', 'Express', 'MongoDB'],
    });

    const response = await request(app)
      .patch('/api/v1/users/me/job-seeker-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        headline: 'Senior Backend Engineer',
        skills: ['Node.js', 'Express', 'MongoDB'],
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('Job seeker profile updated successfully.');
    expect(response.body.data.profile.headline).toBe('Senior Backend Engineer');
  });

  test('PATCH /api/v1/users/me/employer-profile should update employer profile with 200', async () => {
    mockUserRepository.findById.mockResolvedValue({
      ...mockUser,
      role: 'employer',
    });

    mockEmployerProfileRepository.createOrUpdate.mockResolvedValue({
      companyName: 'Acme Corporation',
      description: 'Building great things.',
    });

    const response = await request(app)
      .patch('/api/v1/users/me/employer-profile')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        companyName: 'Acme Corporation',
        description: 'Building great things.',
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('Employer profile updated successfully.');
    expect(response.body.data.profile.companyName).toBe('Acme Corporation');
  });

  test('GET /api/v1/users/:userId should return public user profile', async () => {
    mockJobSeekerProfileRepository.findByUserId.mockResolvedValue({
      headline: 'Software Engineer',
    });

    const response = await request(app)
      .get(`/api/v1/users/${mockUserId}`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('Profile retrieved successfully.');
    expect(response.body.data.profile).toBeDefined();
    expect(response.body.data.profile.firstName).toBe('Test');
    expect(response.body.data.profile.profile.headline).toBe('Software Engineer');
    expect(response.body.data.profile.profileViews).toBe(0);
    expect(mockProfileViewRepository.recordUnique).not.toHaveBeenCalled();
  });

  test('GET /api/v1/users/:userId should return both profiles for a dual-role user', async () => {
    const targetUserId = '507f1f77bcf86cd799439045';
    const targetUser = {
      ...mockUser,
      _id: targetUserId,
      role: 'employer',
      roles: ['job_seeker', 'employer'],
    };
    mockUserRepository.findById.mockImplementation((id) =>
      Promise.resolve(id.toString() === targetUserId ? targetUser : mockUser)
    );
    mockJobSeekerProfileRepository.findByUserId.mockResolvedValue({
      headline: 'Software Engineer',
    });
    mockEmployerProfileRepository.findByUserId.mockResolvedValue({
      companyName: 'Acme Corporation',
    });

    const response = await request(app)
      .get(`/api/v1/users/${targetUserId}`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.profile.roles).toEqual(['job_seeker', 'employer']);
    expect(response.body.data.profile.jobSeekerProfile.headline).toBe('Software Engineer');
    expect(response.body.data.profile.employerProfile.companyName).toBe('Acme Corporation');
  });

  test('counts each authenticated profile viewer only once', async () => {
    const targetUserId = '507f1f77bcf86cd799439044';
    const targetUser = {
      ...mockUser,
      _id: targetUserId,
    };
    mockUserRepository.findById.mockImplementation((userId) =>
      Promise.resolve(userId.toString() === targetUserId ? targetUser : mockUser)
    );
    mockJobSeekerProfileRepository.findByUserId.mockResolvedValue({
      headline: 'Software Engineer',
    });
    mockProfileViewRepository.recordUnique
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    mockProfileViewRepository.countByProfile.mockResolvedValue(1);

    const firstResponse = await request(app)
      .get(`/api/v1/users/${targetUserId}`)
      .set('Authorization', `Bearer ${authToken}`);
    const repeatResponse = await request(app)
      .get(`/api/v1/users/${targetUserId}`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(firstResponse.status).toBe(200);
    expect(repeatResponse.status).toBe(200);
    expect(firstResponse.body.data.profile.profileViews).toBe(1);
    expect(repeatResponse.body.data.profile.profileViews).toBe(1);
    expect(mockProfileViewRepository.recordUnique).toHaveBeenNthCalledWith(
      1,
      targetUserId,
      mockUserId,
    );
    expect(mockProfileViewRepository.recordUnique).toHaveBeenNthCalledWith(
      2,
      targetUserId,
      mockUserId,
    );
  });

  test('GET /api/v1/users/:userId with invalid ID should fail validation with 400', async () => {
    const response = await request(app)
      .get('/api/v1/users/invalid-id-123')
      .set('Authorization', `Bearer ${authToken}`);

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  test('DELETE /api/v1/users/me/profile should delete profile with 200', async () => {
    mockJobSeekerProfileRepository.deleteByUserId.mockResolvedValue(true);
    mockUserRepository.updateById.mockResolvedValue(true);

    const response = await request(app)
      .delete('/api/v1/users/me/profile')
      .set('Authorization', `Bearer ${authToken}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('Profile deleted successfully.');
  });
});

