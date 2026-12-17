import { describe, expect, jest, test, beforeEach } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockUserId = '507f1f77bcf86cd799439011';
const mockEmployerProfileId = '507f1f77bcf86cd799439022';
const mockJobId = '507f1f77bcf86cd799439033';

const mockEmployerUser = {
  _id: mockUserId,
  firstName: 'Employer',
  lastName: 'User',
  email: 'employer@example.com',
  role: 'employer',
  emailVerified: true,
  status: 'active',
  tokenVersion: 0,
};

const mockJob = {
  _id: mockJobId,
  employer: mockUserId,
  employerId: mockUserId,
  employerProfile: mockEmployerProfileId,
  employerProfileId: mockEmployerProfileId,
  title: 'Senior Node Developer',
  normalizedTitle: 'senior node developer',
  description: 'We are looking for a Senior Node Developer with experience in Express.',
  employmentType: 'full_time',
  workMode: 'remote',
  experienceLevel: 'senior',
  skills: ['Node.js', 'Express', 'MongoDB'],
  status: 'draft',
  applicationCount: 0,
  viewCount: 0,
  openings: 2,
  vacancies: 2,
};

const mockUserRepository = {
  findById: jest.fn(),
};

const mockEmployerProfileRepository = {
  findByUserId: jest.fn(),
};

const mockJobRepository = {
  create: jest.fn(),
  findById: jest.fn(),
  findByIdForOwner: jest.fn(),
  updateByIdForOwner: jest.fn(),
  createReviewRequest: jest.fn(),
  deleteByIdForOwner: jest.fn(),
  findMany: jest.fn(),
  count: jest.fn(),
  incrementViewCount: jest.fn(),
  incrementApplicationCount: jest.fn(),
};

const mockPlatformSettingsService = {
  getJobApprovalRequired: jest.fn(),
  getAutoCloseJobsAfterDays: jest.fn(),
};

const mockFeatureAccessService = {
  getAccess: jest.fn().mockResolvedValue({
    plan: 'free',
    features: {},
    limits: { jobPosts: 3 },
    usage: {},
  }),
};

const mockApplicationRepository = {
  findEmployerApplications: jest.fn(),
  countEmployerApplications: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/repositories/user.repository.js',
  () => ({ default: mockUserRepository })
);

jest.unstable_mockModule(
  '../../../src/repositories/employerProfile.repository.js',
  () => ({ default: mockEmployerProfileRepository })
);

jest.unstable_mockModule(
  '../../../src/repositories/job.repository.js',
  () => ({ default: mockJobRepository })
);

jest.unstable_mockModule(
  '../../../src/repositories/application.repository.js',
  () => ({ default: mockApplicationRepository })
);

jest.unstable_mockModule(
  '../../../src/services/platformSettings.service.js',
  () => ({ default: mockPlatformSettingsService }),
);

jest.unstable_mockModule(
  '../../../src/services/featureAccess.service.js',
  () => ({ default: mockFeatureAccessService }),
);

const { default: app } = await import('../../../src/app.js');
const { default: env } = await import('../../../src/config/env.js');
const { eventEmitter } = await import('../../../src/events/eventEmitter.js');

const employerToken = jwt.sign(
  {
    sub: mockUserId,
    role: 'employer',
    tokenVersion: 0,
  },
  env.JWT_SECRET || 'testjwtsecretstring1234567890123456',
  {
    issuer: env.JWT_ISSUER || undefined,
    audience: env.JWT_AUDIENCE || undefined,
  }
);

describe('Jobs API Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserRepository.findById.mockResolvedValue(mockEmployerUser);
    mockPlatformSettingsService.getJobApprovalRequired.mockResolvedValue(false);
    mockPlatformSettingsService.getAutoCloseJobsAfterDays.mockResolvedValue(0);
    mockJobRepository.count.mockResolvedValue(0);
  });

  describe('multi-device authentication', () => {
    test('allows a valid token when another device has a different session token', async () => {
      mockUserRepository.findById.mockResolvedValue({
        ...mockEmployerUser,
        sessionToken: 'token-from-another-device',
      });
      mockJobRepository.findMany.mockResolvedValue([]);
      mockJobRepository.count.mockResolvedValue(0);

      const response = await request(app)
        .get('/api/v1/jobs/mine')
        .set('Authorization', `Bearer ${employerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual([]);
    });

    test('prefers the current bearer token over a stale cookie token', async () => {
      const staleCookieToken = jwt.sign(
        {
          sub: mockUserId,
          tokenVersion: 1,
        },
        env.JWT_SECRET || 'testjwtsecretstring1234567890123456',
      );
      mockJobRepository.findMany.mockResolvedValue([]);
      mockJobRepository.count.mockResolvedValue(0);

      const response = await request(app)
        .get('/api/v1/jobs/mine')
        .set('Cookie', `refreshToken=${staleCookieToken}`)
        .set('Authorization', `Bearer ${employerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual([]);
    });

    test('falls back to a current cookie when the bearer token is stale for the same account', async () => {
      const staleBearerToken = jwt.sign(
        {
          sub: mockUserId,
          tokenVersion: 1,
        },
        env.JWT_SECRET || 'testjwtsecretstring1234567890123456',
      );
      const currentCookieToken = jwt.sign(
        {
          sub: mockUserId,
          tokenVersion: 0,
        },
        env.JWT_SECRET || 'testjwtsecretstring1234567890123456',
      );
      mockJobRepository.findMany.mockResolvedValue([]);
      mockJobRepository.count.mockResolvedValue(0);

      const response = await request(app)
        .get('/api/v1/jobs/mine')
        .set('Authorization', `Bearer ${staleBearerToken}`)
        .set('Cookie', `refreshToken=${currentCookieToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual([]);
    });

    test('rejects a token after its token version has been revoked', async () => {
      mockUserRepository.findById.mockResolvedValue({
        ...mockEmployerUser,
        tokenVersion: 1,
      });

      const response = await request(app)
        .get('/api/v1/jobs/mine')
        .set('Authorization', `Bearer ${employerToken}`);

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('SESSION_REVOKED');
      expect(mockJobRepository.findMany).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/v1/jobs', () => {
    test('should search and return list of jobs with 200', async () => {
      mockJobRepository.findMany.mockResolvedValue([mockJob]);
      mockJobRepository.count.mockResolvedValue(1);

      const res = await request(app)
        .get('/api/v1/jobs?keyword=Node&page=1&limit=10');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.meta).toBeDefined();
      expect(res.body.meta.total).toBe(1);
      expect(mockJobRepository.findMany).toHaveBeenCalledTimes(1);
      expect(mockJobRepository.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          filter: expect.objectContaining({
            isBlocked: { $ne: true },
            status: { $in: ['open', 'published'] },
          }),
        }),
      );
    });

    test('should reject invalid query parameters with 400', async () => {
      const res = await request(app)
        .get('/api/v1/jobs?limit=500');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/jobs', () => {
    test('rejects publishing when the Free active-job limit has been reached', async () => {
      mockEmployerProfileRepository.findByUserId.mockResolvedValue({
        _id: mockEmployerProfileId,
      });
      mockJobRepository.count.mockResolvedValue(3);

      const response = await request(app)
        .post('/api/v1/jobs')
        .set('Authorization', `Bearer ${employerToken}`)
        .send({
          title: 'Senior Node Developer',
          description: 'Build reliable backend services for our product team.',
          employmentType: 'full_time',
          workMode: 'remote',
          experienceLevel: 'senior',
          skills: ['Node.js'],
          status: 'open',
        });

      expect(response.status).toBe(403);
      expect(response.body.code).toBe('SUBSCRIPTION_LIMIT_REACHED');
      expect(mockJobRepository.create).not.toHaveBeenCalled();
    });

    test('publishes an open job immediately and emits the distribution event', async () => {
      const employerProfileId = '507f1f77bcf86cd799439077';
      mockEmployerProfileRepository.findByUserId.mockResolvedValue({
        _id: employerProfileId,
      });
      mockJobRepository.create.mockResolvedValue({
        _id: mockJobId,
        status: 'open',
      });
      const publishedJob = { ...mockJob, _id: mockJobId, status: 'open' };
      mockJobRepository.findById.mockResolvedValue(publishedJob);
      const publishedListener = jest.fn();
      eventEmitter.once('job.published', publishedListener);

      const res = await request(app)
        .post('/api/v1/jobs')
        .set('Authorization', `Bearer ${employerToken}`)
        .send({
          title: 'Senior Node Developer',
          description: 'Build reliable backend services for our product team.',
          employmentType: 'full_time',
          workMode: 'remote',
          experienceLevel: 'senior',
          skills: ['Node.js'],
          status: 'open',
        });

      eventEmitter.off('job.published', publishedListener);
      expect(res.status).toBe(201);
      expect(mockJobRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'open',
          publishedAt: expect.any(Date),
        }),
      );
      expect(publishedListener).toHaveBeenCalledWith(publishedJob);
    });

    test('keeps new jobs private until admin approval when the setting is enabled', async () => {
      mockPlatformSettingsService.getJobApprovalRequired.mockResolvedValue(true);
      mockEmployerProfileRepository.findByUserId.mockResolvedValue({
        _id: mockEmployerProfileId,
      });
      const pendingJob = {
        ...mockJob,
        status: 'draft',
        approvalStatus: 'pending',
      };
      mockJobRepository.create.mockResolvedValue(pendingJob);
      mockJobRepository.findById.mockResolvedValue(pendingJob);

      const response = await request(app)
        .post('/api/v1/jobs')
        .set('Authorization', `Bearer ${employerToken}`)
        .send({
          title: 'Senior Node Developer',
          description: 'Build reliable backend services for our product team.',
          employmentType: 'full_time',
          workMode: 'remote',
          experienceLevel: 'senior',
          skills: ['Node.js'],
          status: 'open',
        });

      expect(response.status).toBe(201);
      expect(response.body.data.job.approvalStatus).toBe('pending');
      expect(mockJobRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'draft',
          approvalStatus: 'pending',
          publishedAt: null,
        }),
      );
    });

    test('sets the configured automatic closing date when publishing a job', async () => {
      mockPlatformSettingsService.getAutoCloseJobsAfterDays.mockResolvedValue(7);
      mockEmployerProfileRepository.findByUserId.mockResolvedValue({
        _id: mockEmployerProfileId,
      });
      mockJobRepository.create.mockResolvedValue({
        ...mockJob,
        _id: mockJobId,
        status: 'open',
      });
      mockJobRepository.findById.mockResolvedValue({
        ...mockJob,
        _id: mockJobId,
        status: 'open',
      });

      const response = await request(app)
        .post('/api/v1/jobs')
        .set('Authorization', `Bearer ${employerToken}`)
        .send({
          title: 'Senior Node Developer',
          description: 'Build reliable backend services for our product team.',
          employmentType: 'full_time',
          workMode: 'remote',
          experienceLevel: 'senior',
          skills: ['Node.js'],
          status: 'open',
        });

      expect(response.status).toBe(201);
      const createdJob = mockJobRepository.create.mock.calls[0][0];
      expect(createdJob.autoCloseAt.getTime() - createdJob.publishedAt.getTime()).toBe(
        7 * 24 * 60 * 60 * 1000,
      );
    });
  });

  describe('GET /api/v1/jobs/:jobId', () => {
    test('should return a single job by ID with 200', async () => {
      const openJob = {
        ...mockJob,
        status: 'open',
        employer: {
          _id: mockUserId,
          firstName: 'Employer',
          email: 'private@example.com',
        },
      };
      mockJobRepository.findById.mockResolvedValue(openJob);
      mockJobRepository.incrementViewCount.mockResolvedValue(true);

      const res = await request(app)
        .get(`/api/v1/jobs/${mockJobId}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.job._id).toBe(mockJobId);
      expect(res.body.data.job.employer).not.toHaveProperty('email');
      expect(mockJobRepository.findById).toHaveBeenCalledWith(mockJobId);
      expect(mockJobRepository.incrementViewCount).toHaveBeenCalledWith(mockJobId);
    });

    describe('POST /api/v1/jobs/:jobId/review-request', () => {
      test('allows the owning employer to request review of a blocked job', async () => {
        mockJobRepository.findByIdForOwner.mockResolvedValue({
          ...mockJob,
          isBlocked: true,
        });
        mockJobRepository.createReviewRequest.mockResolvedValue({
          ...mockJob,
          isBlocked: true,
          reviewRequest: { reason: 'This posting follows the platform policy.', status: 'pending' },
        });

        const response = await request(app)
          .post(`/api/v1/jobs/${mockJobId}/review-request`)
          .set('Authorization', `Bearer ${employerToken}`)
          .send({ reason: 'This posting follows the platform policy.' });

        expect(response.status).toBe(201);
        expect(response.body.data.job.reviewRequest.status).toBe('pending');
        expect(mockJobRepository.createReviewRequest).toHaveBeenCalledWith(
          mockJobId,
          mockUserId,
          'This posting follows the platform policy.',
        );
      });

      test('rejects review requests for jobs not owned by the employer', async () => {
        mockJobRepository.findByIdForOwner.mockResolvedValue(null);

        const response = await request(app)
          .post(`/api/v1/jobs/${mockJobId}/review-request`)
          .set('Authorization', `Bearer ${employerToken}`)
          .send({ reason: 'Please review this job listing.' });

        expect(response.status).toBe(404);
        expect(mockJobRepository.createReviewRequest).not.toHaveBeenCalled();
      });

      test('prevents a second pending review request', async () => {
        mockJobRepository.findByIdForOwner.mockResolvedValue({
          ...mockJob,
          isBlocked: true,
          reviewRequest: { status: 'pending' },
        });

        const response = await request(app)
          .post(`/api/v1/jobs/${mockJobId}/review-request`)
          .set('Authorization', `Bearer ${employerToken}`)
          .send({ reason: 'Please review this job listing again.' });

        expect(response.status).toBe(409);
        expect(mockJobRepository.createReviewRequest).not.toHaveBeenCalled();
      });
    });

    test('should return 400 for invalid jobId format', async () => {
      const res = await request(app)
        .get('/api/v1/jobs/not-a-valid-object-id');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should return 404 if job does not exist', async () => {
      mockJobRepository.findById.mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/v1/jobs/${mockJobId}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/not found/i);
    });

    test('should hide blocked listings from direct job details', async () => {
      mockJobRepository.findById.mockResolvedValue({
        ...mockJob,
        status: 'open',
        isBlocked: true,
      });

      const res = await request(app)
        .get(`/api/v1/jobs/${mockJobId}`);

      expect(res.status).toBe(404);
      expect(res.body.message).toMatch(/not found/i);
      expect(mockJobRepository.incrementViewCount).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/v1/jobs/:jobId/applications', () => {
    test('should return applications for a job to the employer with 200', async () => {
      mockApplicationRepository.findEmployerApplications.mockResolvedValue([]);
      mockApplicationRepository.countEmployerApplications.mockResolvedValue(0);

      const res = await request(app)
        .get(`/api/v1/jobs/${mockJobId}/applications`)
        .set('Authorization', `Bearer ${employerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(mockApplicationRepository.findEmployerApplications).toHaveBeenCalledWith(
        expect.objectContaining({
          employerId: mockUserId,
          filter: expect.objectContaining({
            $or: [{ job: mockJobId }, { jobId: mockJobId }],
          }),
        })
      );
    });
  });

  describe('PATCH /api/v1/jobs/:jobId', () => {
    test('should update job by owner with 200', async () => {
      mockJobRepository.findByIdForOwner.mockResolvedValue(mockJob);
      const updatedJob = { ...mockJob, title: 'Lead Node Developer' };
      mockJobRepository.updateByIdForOwner.mockResolvedValue(updatedJob);

      const res = await request(app)
        .patch(`/api/v1/jobs/${mockJobId}`)
        .set('Authorization', `Bearer ${employerToken}`)
        .send({
          title: 'Lead Node Developer',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.job.title).toBe('Lead Node Developer');
      expect(mockJobRepository.findByIdForOwner).toHaveBeenCalledWith(mockJobId, mockUserId);
      expect(mockJobRepository.updateByIdForOwner).toHaveBeenCalledWith(
        mockJobId,
        mockUserId,
        expect.objectContaining({
          title: 'Lead Node Developer',
          normalizedTitle: 'lead node developer',
        })
      );
    });

    test('should return 404 if job is not found or not owned by user', async () => {
      mockJobRepository.findByIdForOwner.mockResolvedValue(null);

      const res = await request(app)
        .patch(`/api/v1/jobs/${mockJobId}`)
        .set('Authorization', `Bearer ${employerToken}`)
        .send({
          title: 'Lead Node Developer',
        });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    test('should return 400 if trying to reopen an archived job', async () => {
      const archivedJob = { ...mockJob, status: 'archived' };
      mockJobRepository.findByIdForOwner.mockResolvedValue(archivedJob);

      const res = await request(app)
        .patch(`/api/v1/jobs/${mockJobId}`)
        .set('Authorization', `Bearer ${employerToken}`)
        .send({
          status: 'open',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/archived/i);
    });
  });

  describe('DELETE /api/v1/jobs/:jobId', () => {
    test('should delete job by owner with 200', async () => {
      mockJobRepository.findByIdForOwner.mockResolvedValue(mockJob);
      mockJobRepository.deleteByIdForOwner.mockResolvedValue(mockJob);

      const res = await request(app)
        .delete(`/api/v1/jobs/${mockJobId}`)
        .set('Authorization', `Bearer ${employerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Job deleted successfully.');
      expect(mockJobRepository.deleteByIdForOwner).toHaveBeenCalledWith(mockJobId, mockUserId);
    });

    test('should return 409 if job has existing applications', async () => {
      const jobWithApps = { ...mockJob, applicationCount: 3 };
      mockJobRepository.findByIdForOwner.mockResolvedValue(jobWithApps);

      const res = await request(app)
        .delete(`/api/v1/jobs/${mockJobId}`)
        .set('Authorization', `Bearer ${employerToken}`);

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/applications/i);
    });

    test('should return 404 if job not found or not owned', async () => {
      mockJobRepository.findByIdForOwner.mockResolvedValue(null);

      const res = await request(app)
        .delete(`/api/v1/jobs/${mockJobId}`)
        .set('Authorization', `Bearer ${employerToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('PATCH /api/v1/jobs/:jobId/status', () => {
    test('should change status from draft to open with 200', async () => {
      mockJobRepository.findByIdForOwner.mockResolvedValue(mockJob);
      const openJob = { ...mockJob, status: 'open' };
      mockJobRepository.updateByIdForOwner.mockResolvedValue(openJob);

      const res = await request(app)
        .patch(`/api/v1/jobs/${mockJobId}/status`)
        .set('Authorization', `Bearer ${employerToken}`)
        .send({
          status: 'open',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.job.status).toBe('open');
      expect(mockJobRepository.updateByIdForOwner).toHaveBeenCalledWith(
        mockJobId,
        mockUserId,
        expect.objectContaining({
          status: 'open',
          publishedAt: expect.any(Date),
        })
      );
    });

    test('should reject invalid transition with 400', async () => {
      mockJobRepository.findByIdForOwner.mockResolvedValue(mockJob);

      const res = await request(app)
        .patch(`/api/v1/jobs/${mockJobId}/status`)
        .set('Authorization', `Bearer ${employerToken}`)
        .send({
          status: 'closed',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/cannot change job status/i);
    });

    test('should return 400 if status body is missing or invalid', async () => {
      const res = await request(app)
        .patch(`/api/v1/jobs/${mockJobId}/status`)
        .set('Authorization', `Bearer ${employerToken}`)
        .send({
          status: 'invalid_status_value',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });
});
