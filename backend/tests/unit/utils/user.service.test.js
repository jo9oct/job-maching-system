import { describe, expect, jest, test } from '@jest/globals';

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
  recordUnique: jest.fn().mockResolvedValue(true),
  countByProfile: jest.fn().mockResolvedValue(0),
};

const mockFeatureAccessService = {
  getAccess: jest.fn().mockResolvedValue({ plan: 'free' }),
};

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

jest.unstable_mockModule(
  '../../../src/repositories/profileView.repository.js',
  () => ({ default: mockProfileViewRepository })
);

jest.unstable_mockModule(
  '../../../src/services/featureAccess.service.js',
  () => ({ default: mockFeatureAccessService })
);

const { default: userService } = await import(
  '../../../src/services/user.service.js'
);

describe('User Service - Profile Endpoints & Logic', () => {
  const userId = '507f1f77bcf86cd799439011';

  test('getMyProfile should return sanitized user and job seeker profile', async () => {
    mockUserRepository.findById.mockResolvedValue({
      _id: userId,
      firstName: 'Alice',
      lastName: 'Smith',
      role: 'job_seeker',
      passwordHash: 'secret-hash',
    });
    mockJobSeekerProfileRepository.findByUserId.mockResolvedValue({
      headline: 'Software Engineer',
      skills: ['JavaScript', 'Node.js'],
    });

    const result = await userService.getMyProfile(userId);

    expect(result).toBeDefined();
    expect(result.user).toBeDefined();
    expect(result.user.passwordHash).toBeUndefined();
    expect(result.user.firstName).toBe('Alice');
    expect(result.profile.headline).toBe('Software Engineer');
  });

  test('getMyProfile should return sanitized user and employer profile', async () => {
    mockUserRepository.findById.mockResolvedValue({
      _id: userId,
      firstName: 'Bob',
      lastName: 'Manager',
      role: 'employer',
      passwordHash: 'secret-hash',
    });
    mockEmployerProfileRepository.findByUserId.mockResolvedValue({
      companyName: 'Tech Corp',
    });

    const result = await userService.getMyProfile(userId);

    expect(result).toBeDefined();
    expect(result.user.role).toBe('employer');
    expect(result.profile.companyName).toBe('Tech Corp');
  });

  test('updateUser should sanitize and update basic user info', async () => {
    mockUserRepository.updateById.mockResolvedValue({
      _id: userId,
      firstName: 'UpdatedName',
      lastName: 'Smith',
      bio: 'New bio',
      location: { address: 'New Location' },
    });

    const result = await userService.updateUser(userId, {
      firstName: 'UpdatedName',
      bio: 'New bio',
      location: 'New Location',
      role: 'admin', // Should be stripped
    });

    expect(result.firstName).toBe('UpdatedName');
    expect(mockUserRepository.updateById).toHaveBeenCalledWith(
      userId,
      expect.objectContaining({
        firstName: 'UpdatedName',
        bio: 'New bio',
        location: { address: 'New Location' },
      })
    );
  });

  test('only Pro users can change advertisement visibility', async () => {
    mockUserRepository.updateById.mockClear();
    mockFeatureAccessService.getAccess.mockResolvedValue({ plan: 'free' });

    await expect(
      userService.updateUser(userId, {
        advertisementPreferences: { showAds: false },
      }),
    ).rejects.toMatchObject({
      statusCode: 403,
      code: 'PRO_FEATURE_REQUIRED',
    });

    expect(mockUserRepository.updateById).not.toHaveBeenCalled();
  });

  test('Pro users can persist their advertisement visibility preference', async () => {
    mockFeatureAccessService.getAccess.mockResolvedValue({ plan: 'pro' });
    mockUserRepository.updateById.mockResolvedValue({
      _id: userId,
      advertisementPreferences: { showAds: false },
    });

    await userService.updateUser(userId, {
      advertisementPreferences: { showAds: false },
    });

    expect(mockUserRepository.updateById).toHaveBeenCalledWith(
      userId,
      { advertisementPreferences: { showAds: false } },
    );
  });

  test('updateJobSeekerProfile should enforce job_seeker role and update profile', async () => {
    mockUserRepository.findById.mockResolvedValue({
      _id: userId,
      role: 'job_seeker',
    });
    mockJobSeekerProfileRepository.createOrUpdate.mockResolvedValue({
      headline: 'Fullstack Dev',
      skills: ['React', 'Node'],
    });

    const result = await userService.updateJobSeekerProfile(userId, {
      headline: 'Fullstack Dev',
      skills: ['React', 'Node'],
    });

    expect(result.headline).toBe('Fullstack Dev');
    expect(mockJobSeekerProfileRepository.createOrUpdate).toHaveBeenCalledWith(
      userId,
      { headline: 'Fullstack Dev', skills: ['React', 'Node'] }
    );
  });

  test('updateJobSeekerProfile should reject non-job_seeker roles', async () => {
    mockUserRepository.findById.mockResolvedValue({
      _id: userId,
      role: 'employer',
    });

    await expect(
      userService.updateJobSeekerProfile(userId, { headline: 'Developer' })
    ).rejects.toThrow('Only job seekers can manage a job-seeker profile.');
  });

  test('updateEmployerProfile should enforce employer role and map description', async () => {
    mockUserRepository.findById.mockResolvedValue({
      _id: userId,
      role: 'employer',
    });
    mockEmployerProfileRepository.createOrUpdate.mockResolvedValue({
      companyName: 'Innovative Tech',
      description: 'We build cool software.',
    });

    const result = await userService.updateEmployerProfile(userId, {
      companyName: 'Innovative Tech',
      companyDescription: 'We build cool software.',
    });

    expect(result.companyName).toBe('Innovative Tech');
    expect(mockEmployerProfileRepository.createOrUpdate).toHaveBeenCalledWith(
      userId,
      expect.objectContaining({
        companyName: 'Innovative Tech',
        description: 'We build cool software.',
      })
    );
  });

  test('updateEmployerProfile should authorize an employer workspace on a dual-role account', async () => {
    mockUserRepository.findById.mockResolvedValue({
      _id: userId,
      role: 'job_seeker',
      roles: ['job_seeker', 'employer'],
    });
    mockEmployerProfileRepository.createOrUpdate.mockResolvedValue({
      companyName: 'Dual Workspace Ltd',
    });

    const result = await userService.updateEmployerProfile(userId, {
      companyName: 'Dual Workspace Ltd',
    });

    expect(result.companyName).toBe('Dual Workspace Ltd');
    expect(mockEmployerProfileRepository.createOrUpdate).toHaveBeenCalledWith(
      userId,
      { companyName: 'Dual Workspace Ltd' }
    );
  });

  test('updateEmployerProfile should reject non-employer roles', async () => {
    mockUserRepository.findById.mockResolvedValue({
      _id: userId,
      role: 'job_seeker',
    });

    await expect(
      userService.updateEmployerProfile(userId, { companyName: 'Corp' })
    ).rejects.toThrow('Only employers can manage an employer profile.');
  });

  test('getPublicProfile should return public user info with profile', async () => {
    mockUserRepository.findById.mockResolvedValue({
      _id: userId,
      firstName: 'Alice',
      lastName: 'Smith',
      role: 'job_seeker',
      bio: 'Open to work',
      profileImage: 'https://example.com/avatar.png',
      status: 'active',
      createdAt: new Date(),
    });
    mockJobSeekerProfileRepository.findByUserId.mockResolvedValue({
      headline: 'Software Engineer',
    });

    const result = await userService.getPublicProfile(userId);

    expect(result).toBeDefined();
    expect(result.id).toBe(userId);
    expect(result.firstName).toBe('Alice');
    expect(result.avatarUrl).toBe('https://example.com/avatar.png');
    expect(result.profile.headline).toBe('Software Engineer');
  });

  test('getPublicProfile should reject invalid ObjectId', async () => {
    await expect(
      userService.getPublicProfile('not-valid-id')
    ).rejects.toThrow('Invalid user identifier.');
  });

  test('deleteMyProfile should delete role profile and soft delete user', async () => {
    mockUserRepository.findById.mockResolvedValue({
      _id: userId,
      role: 'job_seeker',
      tokenVersion: 2,
    });
    mockJobSeekerProfileRepository.deleteByUserId.mockResolvedValue(true);
    mockUserRepository.updateById.mockResolvedValue(true);

    const result = await userService.deleteMyProfile(userId);

    expect(result.message).toBe('Profile deleted successfully.');
    expect(mockJobSeekerProfileRepository.deleteByUserId).toHaveBeenCalledWith(userId);
    expect(mockUserRepository.updateById).toHaveBeenCalledWith(
      userId,
      expect.objectContaining({
        status: 'inactive',
        $inc: { tokenVersion: 1 },
      })
    );
  });
});

