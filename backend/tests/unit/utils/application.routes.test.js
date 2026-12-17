import { describe, expect, jest, test, beforeEach } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockJobSeekerId = '507f1f77bcf86cd799439011';
const mockEmployerId = '507f1f77bcf86cd799439022';
const mockJobId = '507f1f77bcf86cd799439033';
const mockApplicationId = '507f1f77bcf86cd799439044';

const mockJobSeekerUser = {
  _id: mockJobSeekerId,
  firstName: 'Job',
  lastName: 'Seeker',
  email: 'seeker@example.com',
  role: 'job_seeker',
  emailVerified: true,
  status: 'active',
  tokenVersion: 0,
};

const mockEmployerUser = {
  _id: mockEmployerId,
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
  employer: mockEmployerId,
  employerId: mockEmployerId,
  title: 'Full Stack Engineer',
  status: 'open',
  applicationCount: 0,
  openings: 5,
};

const mockApplication = {
  _id: mockApplicationId,
  job: mockJobId,
  jobId: mockJobId,
  applicant: mockJobSeekerId,
  applicantId: mockJobSeekerId,
  employer: mockEmployerId,
  employerId: mockEmployerId,
  status: 'submitted',
  coverLetter: 'I am excited about this role.',
  resumeUrl: 'https://example.com/resume.pdf',
  appliedAt: new Date().toISOString(),
};

const mockUserRepository = {
  findById: jest.fn(),
};

const mockJobRepository = {
  findByIdForApplication: jest.fn(),
  incrementApplicationCount: jest.fn(),
};

const mockApplicationRepository = {
  create: jest.fn(),
  findById: jest.fn(),
  findByJobAndApplicant: jest.fn(),
  findByApplicant: jest.fn(),
  countByApplicant: jest.fn(),
  findEmployerApplications: jest.fn(),
  countEmployerApplications: jest.fn(),
  findByIdForApplicant: jest.fn(),
  findByIdForEmployer: jest.fn(),
  updateById: jest.fn(),
};

const mockMediaRepository = {
  findByUrlForUser: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/repositories/user.repository.js',
  () => ({ default: mockUserRepository })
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
  '../../../src/repositories/media.repository.js',
  () => ({ default: mockMediaRepository })
);

const { default: app } = await import('../../../src/app.js');
const { default: env } = await import('../../../src/config/env.js');

const jobSeekerToken = jwt.sign(
  {
    sub: mockJobSeekerId,
    role: 'job_seeker',
    tokenVersion: 0,
  },
  env.JWT_SECRET || 'testjwtsecretstring1234567890123456',
  {
    issuer: env.JWT_ISSUER || undefined,
    audience: env.JWT_AUDIENCE || undefined,
  }
);

const employerToken = jwt.sign(
  {
    sub: mockEmployerId,
    role: 'employer',
    tokenVersion: 0,
  },
  env.JWT_SECRET || 'testjwtsecretstring1234567890123456',
  {
    issuer: env.JWT_ISSUER || undefined,
    audience: env.JWT_AUDIENCE || undefined,
  }
);

describe('Application API Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockMediaRepository.findByUrlForUser.mockResolvedValue(null);
  });

  describe('POST /api/v1/applications/jobs/:jobId', () => {
    beforeEach(() => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
    });

    test('should allow job seeker to apply with 201', async () => {
      mockJobRepository.findByIdForApplication.mockResolvedValue(mockJob);
      mockApplicationRepository.findByJobAndApplicant.mockResolvedValue(null);
      mockApplicationRepository.create.mockResolvedValue(mockApplication);
      mockJobRepository.incrementApplicationCount.mockResolvedValue(true);

      const res = await request(app)
        .post(`/api/v1/applications/jobs/${mockJobId}`)
        .set('Authorization', `Bearer ${jobSeekerToken}`)
        .send({
          coverLetter: 'I am excited about this role.',
          resumeUrl: 'https://example.com/resume.pdf',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.application._id).toBe(mockApplicationId);
      expect(mockJobRepository.findByIdForApplication).toHaveBeenCalledWith(mockJobId);
      expect(mockApplicationRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          jobId: mockJobId,
          applicantId: mockJobSeekerId,
          employerId: mockEmployerId,
          status: 'submitted',
        })
      );
    });

    test('stores extracted text from the applicant-owned resume media', async () => {
      mockJobRepository.findByIdForApplication.mockResolvedValue(mockJob);
      mockApplicationRepository.findByJobAndApplicant.mockResolvedValue(null);
      mockApplicationRepository.create.mockResolvedValue(mockApplication);
      mockJobRepository.incrementApplicationCount.mockResolvedValue(true);
      mockMediaRepository.findByUrlForUser.mockResolvedValue({
        originalName: 'resume.pdf',
        mimeType: 'application/pdf',
        bytes: 2048,
        extractedText: 'Experienced React and Node.js developer.',
      });

      const res = await request(app)
        .post(`/api/v1/applications/jobs/${mockJobId}`)
        .set('Authorization', `Bearer ${jobSeekerToken}`)
        .send({
          coverLetter: 'I am excited about this role.',
          resumeUrl: 'https://res.cloudinary.com/demo/image/upload/resume.pdf',
        });

      expect(res.status).toBe(201);
      expect(mockMediaRepository.findByUrlForUser).toHaveBeenCalledWith(
        'https://res.cloudinary.com/demo/image/upload/resume.pdf',
        mockJobSeekerId,
      );
      expect(mockApplicationRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          resume: expect.objectContaining({
            originalName: 'resume.pdf',
            extractedText: 'Experienced React and Node.js developer.',
          }),
        }),
      );
    });

    test('should reject applications after the job deadline', async () => {
      mockJobRepository.findByIdForApplication.mockResolvedValue({
        ...mockJob,
        applicationDeadline: new Date(Date.now() - 1000),
      });

      const res = await request(app)
        .post(`/api/v1/applications/jobs/${mockJobId}`)
        .set('Authorization', `Bearer ${jobSeekerToken}`)
        .send({ coverLetter: 'I am interested in this role.' });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/deadline has passed/i);
      expect(mockApplicationRepository.create).not.toHaveBeenCalled();
    });

    test('should reject applications after automatic job expiration', async () => {
      mockJobRepository.findByIdForApplication.mockResolvedValue({
        ...mockJob,
        autoCloseAt: new Date(Date.now() - 1000),
      });

      const res = await request(app)
        .post(`/api/v1/applications/jobs/${mockJobId}`)
        .set('Authorization', `Bearer ${jobSeekerToken}`)
        .send({ coverLetter: 'I am interested in this role.' });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/no longer accepting applications/i);
      expect(mockApplicationRepository.create).not.toHaveBeenCalled();
    });

    test('should reject applications to an admin-blocked job', async () => {
      mockJobRepository.findByIdForApplication.mockResolvedValue({
        ...mockJob,
        isBlocked: true,
      });

      const res = await request(app)
        .post(`/api/v1/applications/jobs/${mockJobId}`)
        .set('Authorization', `Bearer ${jobSeekerToken}`)
        .send({ coverLetter: 'I am interested in this role.' });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/blocked/i);
      expect(mockApplicationRepository.create).not.toHaveBeenCalled();
    });

    test('should require an application description', async () => {
      const res = await request(app)
        .post(`/api/v1/applications/jobs/${mockJobId}`)
        .set('Authorization', `Bearer ${jobSeekerToken}`)
        .send({ resumeUrl: 'https://example.com/resume.pdf' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject a whitespace-only application description', async () => {
      const res = await request(app)
        .post(`/api/v1/applications/jobs/${mockJobId}`)
        .set('Authorization', `Bearer ${jobSeekerToken}`)
        .send({ coverLetter: '   ' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject employer from applying with 403', async () => {
      mockUserRepository.findById.mockResolvedValue(mockEmployerUser);

      const res = await request(app)
        .post(`/api/v1/applications/jobs/${mockJobId}`)
        .set('Authorization', `Bearer ${employerToken}`)
        .send({
          coverLetter: 'Trying to apply.',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    test('should reject duplicate application with 409', async () => {
      mockJobRepository.findByIdForApplication.mockResolvedValue(mockJob);
      mockApplicationRepository.findByJobAndApplicant.mockResolvedValue(mockApplication);

      const res = await request(app)
        .post(`/api/v1/applications/jobs/${mockJobId}`)
        .set('Authorization', `Bearer ${jobSeekerToken}`)
        .send({
          coverLetter: 'Duplicate application.',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/already applied/i);
    });
  });

  describe('GET /api/v1/applications/my', () => {
    test('should return job seeker applications with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
      mockApplicationRepository.findByApplicant.mockResolvedValue([mockApplication]);
      mockApplicationRepository.countByApplicant.mockResolvedValue(1);

      const res = await request(app)
        .get('/api/v1/applications/my')
        .set('Authorization', `Bearer ${jobSeekerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.meta.total).toBe(1);
    });
  });

  describe('GET /api/v1/applications/received', () => {
    test('should return employer received applications with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockEmployerUser);
      mockApplicationRepository.findEmployerApplications.mockResolvedValue([mockApplication]);
      mockApplicationRepository.countEmployerApplications.mockResolvedValue(1);

      const res = await request(app)
        .get('/api/v1/applications/received')
        .set('Authorization', `Bearer ${employerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.meta.total).toBe(1);
    });
  });

  describe('GET /api/v1/applications/:applicationId', () => {
    test('should return application details to authorized applicant', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
      mockApplicationRepository.findById.mockResolvedValue(mockApplication);

      const res = await request(app)
        .get(`/api/v1/applications/${mockApplicationId}`)
        .set('Authorization', `Bearer ${jobSeekerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.application._id).toBe(mockApplicationId);
    });

    test('should return 404 if application not found', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
      mockApplicationRepository.findById.mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/v1/applications/${mockApplicationId}`)
        .set('Authorization', `Bearer ${jobSeekerToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('PATCH /api/v1/applications/:applicationId/status', () => {
    test('should allow employer to update status with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockEmployerUser);
      mockApplicationRepository.findByIdForEmployer.mockResolvedValue(mockApplication);
      const updated = { ...mockApplication, status: 'reviewing' };
      mockApplicationRepository.updateById.mockResolvedValue(updated);

      const res = await request(app)
        .patch(`/api/v1/applications/${mockApplicationId}/status`)
        .set('Authorization', `Bearer ${employerToken}`)
        .send({
          status: 'reviewing',
          employerNotes: 'Good candidate.',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.application.status).toBe('reviewing');
      expect(mockApplicationRepository.updateById).toHaveBeenCalledWith(
        mockApplicationId,
        expect.objectContaining({
          status: 'reviewing',
          employerNotes: 'Good candidate.',
          reviewedAt: expect.any(Date),
        })
      );
    });

    test('should reject invalid transition with 400', async () => {
      mockUserRepository.findById.mockResolvedValue(mockEmployerUser);
      mockApplicationRepository.findByIdForEmployer.mockResolvedValue(mockApplication); // status is submitted

      const res = await request(app)
        .patch(`/api/v1/applications/${mockApplicationId}/status`)
        .set('Authorization', `Bearer ${employerToken}`)
        .send({
          status: 'accepted', // submitted cannot transition directly to accepted
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/cannot change application status/i);
    });
  });

  describe('PATCH /api/v1/applications/:applicationId/withdraw', () => {
    test('should allow job seeker to withdraw their application with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
      mockApplicationRepository.findByIdForApplicant.mockResolvedValue(mockApplication);
      const withdrawn = { ...mockApplication, status: 'withdrawn' };
      mockApplicationRepository.updateById.mockResolvedValue(withdrawn);

      const res = await request(app)
        .patch(`/api/v1/applications/${mockApplicationId}/withdraw`)
        .set('Authorization', `Bearer ${jobSeekerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.application.status).toBe('withdrawn');
      expect(mockApplicationRepository.updateById).toHaveBeenCalledWith(
        mockApplicationId,
        { status: 'withdrawn' }
      );
    });

    test('should reject withdrawing an already rejected application with 400', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
      const rejectedApp = { ...mockApplication, status: 'rejected' };
      mockApplicationRepository.findByIdForApplicant.mockResolvedValue(rejectedApp);

      const res = await request(app)
        .patch(`/api/v1/applications/${mockApplicationId}/withdraw`)
        .set('Authorization', `Bearer ${jobSeekerToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/cannot be withdrawn/i);
    });
  });
});

