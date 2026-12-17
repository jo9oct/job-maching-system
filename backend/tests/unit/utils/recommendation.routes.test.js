import { describe, expect, jest, test, beforeEach } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockJobSeekerId = '507f1f77bcf86cd799439011';
const mockEmployerId = '507f1f77bcf86cd799439022';
const mockJobId = '507f1f77bcf86cd799439033';
const mockRecommendationId = '507f1f77bcf86cd799439055';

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

const mockProfile = {
  _id: '507f1f77bcf86cd799439066',
  userId: mockJobSeekerId,
  skills: ['JavaScript', 'Node.js', 'React'],
  experienceLevel: 'senior',
  preferredJobTypes: ['full_time'],
  preferredWorkModes: ['remote'],
};

const mockJob = {
  _id: mockJobId,
  title: 'Senior Node Developer',
  skills: ['Node.js', 'JavaScript'],
  employmentType: 'full_time',
  workMode: 'remote',
  status: 'open',
  employer: mockEmployerId,
};

const mockRecommendation = {
  _id: mockRecommendationId,
  user: mockJobSeekerId,
  userId: mockJobSeekerId,
  type: 'job',
  job: mockJobId,
  targetId: mockJobId,
  score: 85,
  reason: 'Strong skill match.',
  matchedSkills: ['Node.js', 'JavaScript'],
  missingSkills: [],
  status: 'active',
};

const mockUserRepository = {
  findById: jest.fn(),
};

const mockJobSeekerProfileRepository = {
  findByUserId: jest.fn(),
  findMany: jest.fn(),
  createOrUpdate: jest.fn(),
};

const mockJobRepository = {
  findOpenJobs: jest.fn(),
  findById: jest.fn(),
  findByIdForOwner: jest.fn(),
};

const mockRecommendationRepository = {
  create: jest.fn(),
  upsertJobRecommendation: jest.fn(),
  findByUser: jest.fn(),
  countByUser: jest.fn(),
  findLatestByUser: jest.fn(),
};

const mockApplicationRepository = {
  findApplicantIdsByJob: jest.fn(),
};

const mockCandidateRankingService = {
  rankCandidates: jest.fn(),
};

const mockAIFeaturesService = {
  getSettings: jest.fn(),
  requireFeature: jest.fn(),
};

const mockResumeScreeningService = {
  screenApplication: jest.fn(),
};

const mockFeatureAccessService = {
  getAccess: jest.fn(),
  requireProFeature: jest.fn(),
  consumeLimit: jest.fn(),
  releaseLimit: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/ai/candidateRanking.service.js',
  () => ({ default: mockCandidateRankingService })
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
  '../../../src/repositories/job.repository.js',
  () => ({ default: mockJobRepository })
);

jest.unstable_mockModule(
  '../../../src/repositories/recommendation.repository.js',
  () => ({ default: mockRecommendationRepository })
);

jest.unstable_mockModule(
  '../../../src/repositories/application.repository.js',
  () => ({ default: mockApplicationRepository })
);

jest.unstable_mockModule(
  '../../../src/services/aiFeatures.service.js',
  () => ({ default: mockAIFeaturesService })
);

jest.unstable_mockModule(
  '../../../src/services/resumeScreening.service.js',
  () => ({ default: mockResumeScreeningService })
);

jest.unstable_mockModule(
  '../../../src/services/featureAccess.service.js',
  () => ({ default: mockFeatureAccessService })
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

describe('Recommendation API Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAIFeaturesService.getSettings.mockResolvedValue({
      matchingThreshold: 80,
      autoMatching: true,
      resumeScreening: false,
      postAssistant: false,
      autoModeration: false,
      providerEnabled: false,
    });
    mockAIFeaturesService.requireFeature.mockResolvedValue({
      matchingThreshold: 80,
      autoMatching: true,
      providerEnabled: false,
    });
    mockResumeScreeningService.screenApplication.mockResolvedValue({
      applicationId: '507f1f77bcf86cd799439077',
      screening: {
        score: 82,
        recommendation: 'Evidence-based match summary.',
      },
    });
    mockCandidateRankingService.rankCandidates.mockRejectedValue(
      new Error('AI ranking unavailable'),
    );
    mockFeatureAccessService.getAccess.mockResolvedValue({
      plan: 'pro',
      features: { advancedRecommendations: true },
      limits: { jobMatches: 20, askAi: 100 },
      usage: { askAi: { used: 0, limit: 100, remaining: 100 } },
    });
    mockFeatureAccessService.requireProFeature.mockResolvedValue({});
    mockFeatureAccessService.consumeLimit.mockResolvedValue({
      used: 1,
      limit: 100,
      remaining: 99,
    });
  });

  test('returns persisted AI feature controls to an authenticated user', async () => {
    mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);

    const res = await request(app)
      .get('/api/v1/recommendations/features')
      .set('Authorization', `Bearer ${jobSeekerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      matchingThreshold: 80,
      autoMatching: true,
      postAssistant: false,
      providerEnabled: false,
    });
  });

  test('allows an employer to screen only through the application-screening endpoint', async () => {
    mockUserRepository.findById.mockResolvedValue(mockEmployerUser);
    const applicationId = '507f1f77bcf86cd799439077';

    const res = await request(app)
      .post('/api/v1/recommendations/screen-resume')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ applicationId });

    expect(res.status).toBe(200);
    expect(res.body.data.screening.score).toBe(82);
    expect(mockResumeScreeningService.screenApplication).toHaveBeenCalledWith({
      applicationId,
      employerId: mockEmployerId,
    });
  });

  describe('GET /api/v1/recommendations', () => {
    test('should return paginated recommendations with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
      mockRecommendationRepository.findByUser.mockResolvedValue([mockRecommendation]);
      mockRecommendationRepository.countByUser.mockResolvedValue(1);

      const res = await request(app)
        .get('/api/v1/recommendations?page=1&limit=10')
        .set('Authorization', `Bearer ${jobSeekerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.meta.total).toBe(1);
    });
  });

  describe('GET /api/v1/recommendations/latest', () => {
    test('should return latest recommendation with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
      mockRecommendationRepository.findLatestByUser.mockResolvedValue(mockRecommendation);

      const res = await request(app)
        .get('/api/v1/recommendations/latest')
        .set('Authorization', `Bearer ${jobSeekerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data._id).toBe(mockRecommendationId);
    });
  });

  describe('GET /api/v1/recommendations/matches', () => {
    test('should return real-time job matches with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
      mockJobSeekerProfileRepository.findByUserId.mockResolvedValue(mockProfile);
      mockJobRepository.findOpenJobs.mockResolvedValue([mockJob]);

      const res = await request(app)
        .get('/api/v1/recommendations/matches?limit=10')
        .set('Authorization', `Bearer ${jobSeekerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].jobId).toBe(mockJobId);
      expect(res.body.data[0].score).toBeGreaterThan(0);
      expect(res.body.data[0].matchingFactors).toContain(
        'Matches preferred employment type (full_time).',
      );
    });

    test('caps Free recommendations at the configured Free match limit', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
      mockFeatureAccessService.getAccess.mockResolvedValue({
        plan: 'free',
        features: {},
        limits: { jobMatches: 2 },
        usage: {},
      });
      mockJobSeekerProfileRepository.findByUserId.mockResolvedValue(mockProfile);
      mockJobRepository.findOpenJobs.mockResolvedValue([
        mockJob,
        { ...mockJob, _id: '507f1f77bcf86cd799439044' },
        { ...mockJob, _id: '507f1f77bcf86cd799439045' },
      ]);

      const res = await request(app)
        .get('/api/v1/recommendations/matches?limit=20')
        .set('Authorization', `Bearer ${jobSeekerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.meta.total).toBe(2);
    });

    test('paginates scored jobs after ranking them', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
      mockJobSeekerProfileRepository.findByUserId.mockResolvedValue(mockProfile);
      mockJobRepository.findOpenJobs.mockResolvedValue([
        mockJob,
        { ...mockJob, _id: '507f1f77bcf86cd799439044', title: 'Designer', skills: ['Figma'] },
      ]);

      const res = await request(app)
        .get('/api/v1/recommendations/matches?page=2&limit=1')
        .set('Authorization', `Bearer ${jobSeekerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].jobId).toBe('507f1f77bcf86cd799439044');
      expect(res.body.meta.page).toBe(2);
      expect(res.body.meta.total).toBe(2);
    });

    test('should succeed with 200 when user has no profile but passes skills in query', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
      mockJobSeekerProfileRepository.findByUserId.mockResolvedValue(null);
      mockJobRepository.findOpenJobs.mockResolvedValue([mockJob]);

      const res = await request(app)
        .get('/api/v1/recommendations/matches?skills=Node.js,JavaScript')
        .set('Authorization', `Bearer ${jobSeekerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data[0].matchedSkills).toContain('Node.js');
    });

    test('should succeed with 200 even when user has no profile and no query skills', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
      mockJobSeekerProfileRepository.findByUserId.mockResolvedValue(null);
      mockJobRepository.findOpenJobs.mockResolvedValue([mockJob]);

      const res = await request(app)
        .get('/api/v1/recommendations/matches')
        .set('Authorization', `Bearer ${jobSeekerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });
  });

  describe('GET /api/v1/recommendations/matches/:jobId', () => {
    test('should return match details for a specific job with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
      mockJobSeekerProfileRepository.findByUserId.mockResolvedValue(mockProfile);
      mockJobRepository.findById.mockResolvedValue(mockJob);

      const res = await request(app)
        .get(`/api/v1/recommendations/matches/${mockJobId}`)
        .set('Authorization', `Bearer ${jobSeekerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.jobId).toBe(mockJobId);
      expect(res.body.data.matchedSkills).toContain('Node.js');
    });

    test('should return 404 if job not found', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
      mockJobSeekerProfileRepository.findByUserId.mockResolvedValue(mockProfile);
      mockJobRepository.findById.mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/v1/recommendations/matches/${mockJobId}`)
        .set('Authorization', `Bearer ${jobSeekerToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    test('rejects detailed match analysis for Free users', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
      const error = new Error('This feature requires an active Pro subscription.');
      error.statusCode = 403;
      error.code = 'PRO_FEATURE_REQUIRED';
      mockFeatureAccessService.requireProFeature.mockRejectedValueOnce(error);

      const res = await request(app)
        .get(`/api/v1/recommendations/matches/${mockJobId}`)
        .set('Authorization', `Bearer ${jobSeekerToken}`);

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('PRO_FEATURE_REQUIRED');
    });
  });

  describe('POST /api/v1/recommendations/generate', () => {
    test('should generate and persist recommendations with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);
      mockJobSeekerProfileRepository.findByUserId.mockResolvedValue(mockProfile);
      mockJobRepository.findOpenJobs.mockResolvedValue([mockJob]);
      mockRecommendationRepository.upsertJobRecommendation.mockResolvedValue(mockRecommendation);

      const res = await request(app)
        .post('/api/v1/recommendations/generate')
        .set('Authorization', `Bearer ${jobSeekerToken}`)
        .send({ limit: 5 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(mockRecommendationRepository.upsertJobRecommendation).toHaveBeenCalled();
    });
  });

  describe('POST /api/v1/recommendations/rank-candidates', () => {
    test('should rank candidates for an employer job with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockEmployerUser);
      mockJobRepository.findByIdForOwner.mockResolvedValue(mockJob);
      mockJobSeekerProfileRepository.findByUserId.mockResolvedValue(mockProfile);

      const res = await request(app)
        .post('/api/v1/recommendations/rank-candidates')
        .set('Authorization', `Bearer ${employerToken}`)
        .send({
          jobId: mockJobId,
          candidateIds: [mockJobSeekerId],
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data[0].candidateId).toBe(mockJobSeekerId);
    });

    test('should reject non-employer from ranking candidates with 403', async () => {
      mockUserRepository.findById.mockResolvedValue(mockJobSeekerUser);

      const res = await request(app)
        .post('/api/v1/recommendations/rank-candidates')
        .set('Authorization', `Bearer ${jobSeekerToken}`)
        .send({
          jobId: mockJobId,
          candidateIds: [mockJobSeekerId],
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/recommendations/candidates/:jobId', () => {
    test('preserves candidate profile fields when AI returns ranking scores', async () => {
      mockUserRepository.findById.mockResolvedValue(mockEmployerUser);
      mockJobRepository.findByIdForOwner.mockResolvedValue(mockJob);
      mockJobSeekerProfileRepository.findMany.mockResolvedValue([{
        ...mockProfile,
        userId: {
          _id: mockJobSeekerId,
          firstName: 'Job',
          lastName: 'Seeker',
          profileImage: 'https://example.test/avatar.png',
          headline: 'Senior Engineer',
        },
      }]);
      mockCandidateRankingService.rankCandidates.mockResolvedValue([{
        candidateId: mockJobSeekerId,
        score: 90,
        matchedSkills: ['Node.js'],
        missingSkills: [],
        explanation: 'Strong relevant experience.',
      }]);

      const res = await request(app)
        .get(`/api/v1/recommendations/candidates/${mockJobId}`)
        .set('Authorization', `Bearer ${employerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data[0]).toMatchObject({
        candidateId: mockJobSeekerId,
        candidateName: 'Job Seeker',
        candidateAvatar: 'https://example.test/avatar.png',
        candidateRole: 'Senior Engineer',
      });
    });

    test('ranks only applicants when requested', async () => {
      mockUserRepository.findById.mockResolvedValue(mockEmployerUser);
      mockJobRepository.findByIdForOwner.mockResolvedValue(mockJob);
      mockApplicationRepository.findApplicantIdsByJob.mockResolvedValue([
        mockJobSeekerId,
      ]);
      mockJobSeekerProfileRepository.findMany.mockResolvedValue([mockProfile]);
      mockCandidateRankingService.rankCandidates.mockResolvedValue([{
        candidateId: mockJobSeekerId,
        score: 82,
        matchedSkills: ['Node.js'],
        missingSkills: [],
        explanation: 'Relevant skills.',
      }]);

      const res = await request(app)
        .get(`/api/v1/recommendations/candidates/${mockJobId}?scope=applicants&limit=5`)
        .set('Authorization', `Bearer ${employerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.map((candidate) => candidate.candidateId)).toEqual([
        mockJobSeekerId,
      ]);
      expect(mockApplicationRepository.findApplicantIdsByJob).toHaveBeenCalledWith(
        mockJobId,
      );
      expect(mockJobSeekerProfileRepository.findMany).toHaveBeenCalledWith(
        { userId: { $in: [mockJobSeekerId] } },
        { limit: 100 },
      );
    });
  });
});
