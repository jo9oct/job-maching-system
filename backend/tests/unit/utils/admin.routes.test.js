import { describe, expect, jest, test, beforeEach } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockAdminId = '507f1f77bcf86cd799439011';
const mockUserId = '507f1f77bcf86cd799439022';
const mockJobId = '507f1f77bcf86cd799439033';
const mockReportId = '507f1f77bcf86cd799439044';
const mockAdId = '507f1f77bcf86cd799439055';

const mockAdminUser = {
  _id: mockAdminId,
  firstName: 'Admin',
  lastName: 'User',
  email: 'admin@example.com',
  role: 'admin',
  status: 'active',
  emailVerified: true,
  tokenVersion: 0,
};

const mockRegularUser = {
  _id: mockUserId,
  firstName: 'Regular',
  lastName: 'User',
  email: 'regular@example.com',
  role: 'job_seeker',
  status: 'active',
  emailVerified: true,
  tokenVersion: 0,
};

const mockUserRepository = {
  findById: jest.fn(),
  updateById: jest.fn(),
  count: jest.fn(),
  findAll: jest.fn(),
};

const mockJobRepository = {
  findById: jest.fn(),
  updateByIdForOwner: jest.fn(),
  setBlocked: jest.fn(),
  decideReviewRequest: jest.fn(),
  decideApproval: jest.fn(),
  count: jest.fn(),
  findAll: jest.fn(),
};

const mockFeatureAccessService = {
  getAccess: jest.fn().mockResolvedValue({
    plan: 'free',
    features: {},
    limits: { jobPosts: 3 },
    usage: {},
  }),
};

const mockReportRepository = {
  findById: jest.fn(),
  updateById: jest.fn(),
  findAll: jest.fn(),
  findCases: jest.fn(),
  findCaseDetails: jest.fn(),
  updateCaseReports: jest.fn(),
};

const mockPostRepository = {
  findAllForAdmin: jest.fn(),
  findByIdForAdmin: jest.fn(),
  setModerationStatus: jest.fn(),
  setBlocked: jest.fn(),
  decideReviewRequest: jest.fn(),
};

const mockNotificationService = {
  createNotification: jest.fn(),
};

const mockAdvertisementRepository = {
  findById: jest.fn(),
  findSchedules: jest.fn(),
  findScheduleOverlaps: jest.fn(),
  withPlacementLock: jest.fn(),
  updateById: jest.fn(),
  findActive: jest.fn(),
};

const adPrices = Object.fromEntries(
  ['feed', 'jobs', 'sidebar'].map((placement) => [
    placement,
    { 7: 120, 15: 240, 30: 450 },
  ]),
);
const adCapacities = Object.fromEntries(
  ['feed', 'jobs', 'sidebar'].map((placement) => [
    placement,
    { type: 'exclusive', maxAds: 1 },
  ]),
);

const mockAuditLogRepository = {
  create: jest.fn(),
  findAll: jest.fn(),
};

const mockSystemSettingRepository = {
  create: jest.fn(),
  findByKey: jest.fn(),
  findAll: jest.fn(),
  updateByKey: jest.fn(),
  upsertByKey: jest.fn(),
  deleteByKey: jest.fn(),
};

const mockPaymentModel = {
  countDocuments: jest.fn(),
  aggregate: jest.fn(),
};

const mockSubscriptionModel = {
  countDocuments: jest.fn(),
};

const mockJobApplicationModel = {
  countDocuments: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/repositories/user.repository.js',
  () => ({ default: mockUserRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/job.repository.js',
  () => ({ default: mockJobRepository }),
);

jest.unstable_mockModule(
  '../../../src/services/featureAccess.service.js',
  () => ({ default: mockFeatureAccessService }),
);

jest.unstable_mockModule(
  '../../../src/repositories/report.repository.js',
  () => ({ default: mockReportRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/post.repository.js',
  () => ({ default: mockPostRepository }),
);

jest.unstable_mockModule(
  '../../../src/services/notification.service.js',
  () => ({ default: mockNotificationService }),
);

jest.unstable_mockModule(
  '../../../src/repositories/advertisement.repository.js',
  () => ({ default: mockAdvertisementRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/auditLog.repository.js',
  () => ({ default: mockAuditLogRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/systemSetting.repository.js',
  () => ({ default: mockSystemSettingRepository }),
);

jest.unstable_mockModule(
  '../../../src/models/Payment.js',
  () => ({ default: mockPaymentModel }),
);

jest.unstable_mockModule(
  '../../../src/models/Subscription.js',
  () => ({ default: mockSubscriptionModel }),
);

jest.unstable_mockModule(
  '../../../src/models/JobApplication.js',
  () => ({ default: mockJobApplicationModel }),
);

const { default: app } = await import('../../../src/app.js');
const { default: env } = await import('../../../src/config/env.js');

const adminToken = jwt.sign(
  {
    sub: mockAdminId,
    role: 'admin',
    tokenVersion: 0,
  },
  env.JWT_SECRET || 'testjwtsecretstring1234567890123456',
  {
    issuer: env.JWT_ISSUER || undefined,
    audience: env.JWT_AUDIENCE || undefined,
  },
);

const regularToken = jwt.sign(
  {
    sub: mockUserId,
    role: 'job_seeker',
    tokenVersion: 0,
  },
  env.JWT_SECRET || 'testjwtsecretstring1234567890123456',
  {
    issuer: env.JWT_ISSUER || undefined,
    audience: env.JWT_AUDIENCE || undefined,
  },
);

describe('Admin Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAdvertisementRepository.withPlacementLock.mockImplementation(
      async (_placement, operation) => operation(),
    );
    mockAdvertisementRepository.findScheduleOverlaps.mockResolvedValue([]);
    mockPaymentModel.countDocuments.mockResolvedValue(0);
    mockPaymentModel.aggregate.mockResolvedValue([]);
    mockSubscriptionModel.countDocuments.mockResolvedValue(0);
    mockJobApplicationModel.countDocuments.mockResolvedValue(0);
    mockUserRepository.findById.mockImplementation((id) => {
      if (id.toString() === mockAdminId) return Promise.resolve(mockAdminUser);
      return Promise.resolve(mockRegularUser);
    });
  });

  describe('Authorization', () => {
    test('rejects non-admin users with 403 Forbidden', async () => {
      const response = await request(app)
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${regularToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/admin/dashboard', () => {
    test('returns dashboard metrics with 200 OK', async () => {
      mockUserRepository.count.mockResolvedValue(10);
      mockReportRepository.findAll.mockResolvedValue({ total: 2 });
      mockAdvertisementRepository.findActive.mockResolvedValue({ total: 3 });
      mockJobRepository.count.mockResolvedValue(5);
      mockAuditLogRepository.findAll.mockResolvedValue({ total: 20 });

      const response = await request(app)
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.totals.users).toBe(10);
    });
  });

  describe('User Management', () => {
    test('GET /api/v1/admin/users lists users with pagination', async () => {
      mockUserRepository.findAll.mockResolvedValue({
        items: [mockRegularUser],
        total: 1,
        page: 1,
        limit: 20,
      });

      const response = await request(app)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
    });

    test('PATCH /api/v1/admin/users/:id/status updates status', async () => {
      mockUserRepository.updateById.mockResolvedValue({
        ...mockRegularUser,
        status: 'suspended',
      });

      const response = await request(app)
        .patch(`/api/v1/admin/users/${mockUserId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'suspended' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('suspended');
    });

    test('PATCH /api/v1/admin/users/:id/role updates role', async () => {
      mockUserRepository.updateById.mockResolvedValue({
        ...mockRegularUser,
        role: 'employer',
      });

      const response = await request(app)
        .patch(`/api/v1/admin/users/${mockUserId}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'employer' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.role).toBe('employer');
    });
  });

  describe('Job Management', () => {
    test('GET /api/v1/admin/jobs lists jobs with pagination', async () => {
      mockJobRepository.findAll.mockResolvedValue({
        items: [{ _id: mockJobId, title: 'Engineer' }],
        total: 1,
        page: 1,
        limit: 20,
      });

      const response = await request(app)
        .get('/api/v1/admin/jobs')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
    });

    test('GET /api/v1/admin/jobs filters blocked listings', async () => {
      mockJobRepository.findAll.mockResolvedValue({
        items: [],
        total: 0,
        page: 1,
        limit: 20,
      });

      const response = await request(app)
        .get('/api/v1/admin/jobs?blocked=blocked')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(mockJobRepository.findAll).toHaveBeenCalledWith(
        expect.objectContaining({
          filter: { isBlocked: true },
        }),
      );

      await request(app)
        .get('/api/v1/admin/jobs?blocked=unblocked')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(mockJobRepository.findAll).toHaveBeenLastCalledWith(
        expect.objectContaining({
          filter: { isBlocked: { $ne: true } },
        }),
      );
    });

    test('GET /api/v1/admin/jobs filters jobs awaiting publication approval', async () => {
      mockJobRepository.findAll.mockResolvedValue({
        items: [],
        total: 0,
        page: 1,
        limit: 20,
      });

      const response = await request(app)
        .get('/api/v1/admin/jobs?approvalStatus=pending')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(mockJobRepository.findAll).toHaveBeenCalledWith(
        expect.objectContaining({
          filter: { approvalStatus: 'pending' },
        }),
      );
    });

    test('PATCH /api/v1/admin/jobs/:id/block blocks and unblocks listings', async () => {
      mockJobRepository.findById.mockResolvedValue({ _id: mockJobId });
      mockJobRepository.setBlocked
        .mockResolvedValueOnce({ _id: mockJobId, isBlocked: true })
        .mockResolvedValueOnce({ _id: mockJobId, isBlocked: false });

      const blockResponse = await request(app)
        .patch(`/api/v1/admin/jobs/${mockJobId}/block`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ blocked: true, reason: 'Posting violates job listing policies.' });

      const unblockResponse = await request(app)
        .patch(`/api/v1/admin/jobs/${mockJobId}/block`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ blocked: false });

      expect(blockResponse.status).toBe(200);
      expect(blockResponse.body.data.isBlocked).toBe(true);
      expect(unblockResponse.status).toBe(200);
      expect(unblockResponse.body.data.isBlocked).toBe(false);
      expect(mockJobRepository.setBlocked).toHaveBeenCalledWith(
        mockJobId,
        true,
        'Posting violates job listing policies.',
      );
    });

    test('requires a reason to block a job', async () => {
      const response = await request(app)
        .patch(`/api/v1/admin/jobs/${mockJobId}/block`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ blocked: true });

      expect(response.status).toBe(400);
    });

    test('admin can approve an employer review request and unblock the job', async () => {
      mockJobRepository.findById.mockResolvedValue({
        _id: mockJobId,
        isBlocked: true,
        reviewRequest: { status: 'pending' },
      });
      mockJobRepository.decideReviewRequest.mockResolvedValue({
        _id: mockJobId,
        isBlocked: false,
        reviewRequest: { status: 'approved' },
      });

      const response = await request(app)
        .patch(`/api/v1/admin/jobs/${mockJobId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ decision: 'approve', decisionReason: 'The listing now meets policy.' });

      expect(response.status).toBe(200);
      expect(response.body.data.isBlocked).toBe(false);
      expect(response.body.data.reviewRequest.status).toBe('approved');
      expect(mockJobRepository.decideReviewRequest).toHaveBeenCalledWith(
        mockJobId,
        'approve',
        'The listing now meets policy.',
        mockAdminId,
      );
    });

    test('admin can reject an employer review request and keep the job blocked', async () => {
      mockJobRepository.findById.mockResolvedValue({
        _id: mockJobId,
        isBlocked: true,
        reviewRequest: { status: 'pending' },
      });
      mockJobRepository.decideReviewRequest.mockResolvedValue({
        _id: mockJobId,
        isBlocked: true,
        reviewRequest: { status: 'rejected' },
      });

      const response = await request(app)
        .patch(`/api/v1/admin/jobs/${mockJobId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ decision: 'reject', decisionReason: 'The issue is still present.' });

      expect(response.status).toBe(200);
      expect(response.body.data.isBlocked).toBe(true);
      expect(response.body.data.reviewRequest.status).toBe('rejected');
    });

    test('admin can approve a job awaiting publication approval', async () => {
      mockJobRepository.count.mockResolvedValue(0);
      mockJobRepository.findById.mockResolvedValue({
        _id: mockJobId,
        employer: mockUserId,
        approvalStatus: 'pending',
      });
      mockJobRepository.decideApproval.mockResolvedValue({
        _id: mockJobId,
        employer: mockUserId,
        status: 'open',
        approvalStatus: 'approved',
      });
      mockNotificationService.createNotification.mockResolvedValue({});

      const response = await request(app)
        .patch(`/api/v1/admin/jobs/${mockJobId}/approval`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ decision: 'approve', decisionReason: 'The listing is complete.' });

      expect(response.status).toBe(200);
      expect(response.body.data.approvalStatus).toBe('approved');
      expect(mockJobRepository.decideApproval).toHaveBeenCalledWith(
        mockJobId,
        expect.objectContaining({
          status: 'open',
          approvalStatus: 'approved',
        }),
        mockAdminId,
      );
      expect(mockNotificationService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientId: mockUserId,
          resourceId: mockJobId,
        }),
      );
    });

    test('PATCH /api/v1/admin/jobs/:id/status updates job status', async () => {
      mockJobRepository.findById.mockResolvedValue({ _id: mockJobId, status: 'draft' });
      mockJobRepository.updateByIdForOwner.mockResolvedValue({ _id: mockJobId, status: 'open' });

      const response = await request(app)
        .patch(`/api/v1/admin/jobs/${mockJobId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'open' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('Media Post Moderation', () => {
    test('lists media posts with report counts and pagination', async () => {
      mockPostRepository.findAllForAdmin.mockResolvedValue({
        items: [{ _id: mockJobId, content: 'Community update', reportCount: 2 }],
        total: 1,
      });

      const response = await request(app)
        .get('/api/v1/admin/media/posts?page=1&limit=20&status=active')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data[0].reportCount).toBe(2);
      expect(response.body.meta.total).toBe(1);
      expect(mockPostRepository.findAllForAdmin).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'active' }),
      );
    });

    test('requires an admin to list media posts', async () => {
      const response = await request(app)
        .get('/api/v1/admin/media/posts')
        .set('Authorization', `Bearer ${regularToken}`);

      expect(response.status).toBe(403);
    });

    test('blocks a post with a reason and notifies its owner', async () => {
      mockPostRepository.findByIdForAdmin.mockResolvedValue({
        _id: mockJobId,
        authorId: mockUserId,
        isBlocked: false,
        deletedAt: null,
      });
      mockPostRepository.setBlocked.mockResolvedValue({
        _id: mockJobId,
        isBlocked: true,
        blockReason: 'Violates content policies.',
      });
      mockAuditLogRepository.create.mockResolvedValue({ _id: mockReportId });
      mockNotificationService.createNotification.mockResolvedValue({ _id: mockReportId });

      const response = await request(app)
        .patch(`/api/v1/admin/media/posts/${mockJobId}/block`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ blocked: true, reason: 'Violates content policies.' });

      expect(response.status).toBe(200);
      expect(response.body.data.isBlocked).toBe(true);
      expect(mockPostRepository.setBlocked).toHaveBeenCalledWith(
        mockJobId,
        true,
        'Violates content policies.',
        mockAdminId,
      );
      expect(mockNotificationService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientId: mockUserId,
          title: 'Post blocked by moderation',
        }),
      );
    });

    test('rejects blocking without a reason', async () => {
      const response = await request(app)
        .patch(`/api/v1/admin/media/posts/${mockJobId}/block`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ blocked: true });

      expect(response.status).toBe(400);
      expect(mockPostRepository.setBlocked).not.toHaveBeenCalled();
    });

    test('approves a pending post review request and unblocks the post', async () => {
      mockPostRepository.findByIdForAdmin.mockResolvedValue({
        _id: mockJobId,
        authorId: mockUserId,
        isBlocked: true,
        reviewRequest: { status: 'pending', reason: 'I fixed the issue.' },
      });
      mockPostRepository.decideReviewRequest.mockResolvedValue({
        _id: mockJobId,
        isBlocked: false,
        reviewRequest: { status: 'approved' },
      });
      mockAuditLogRepository.create.mockResolvedValue({ _id: mockReportId });
      mockNotificationService.createNotification.mockResolvedValue({ _id: mockReportId });

      const response = await request(app)
        .patch(`/api/v1/admin/media/posts/${mockJobId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ decision: 'approve', decisionReason: 'Thanks for correcting this.' });

      expect(response.status).toBe(200);
      expect(response.body.data.isBlocked).toBe(false);
      expect(mockPostRepository.decideReviewRequest).toHaveBeenCalledWith(
        mockJobId,
        'approve',
        'Thanks for correcting this.',
        mockAdminId,
      );
    });

    test('removes a post with a reason and records the action', async () => {
      mockPostRepository.findByIdForAdmin.mockResolvedValue({
        _id: mockJobId,
        deletedAt: null,
      });
      mockPostRepository.setModerationStatus.mockResolvedValue({
        _id: mockJobId,
        deletedAt: new Date().toISOString(),
        moderationReason: 'Violates content policies.',
      });
      mockAuditLogRepository.create.mockResolvedValue({ _id: mockReportId });

      const response = await request(app)
        .patch(`/api/v1/admin/media/posts/${mockJobId}/moderation`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ removed: true, reason: 'Violates content policies.' });

      expect(response.status).toBe(200);
      expect(response.body.data.moderationReason).toBe('Violates content policies.');
      expect(mockPostRepository.setModerationStatus).toHaveBeenCalledWith(
        mockJobId,
        true,
        'Violates content policies.',
        mockAdminId,
      );
      expect(mockAuditLogRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'MEDIA_POST_REMOVED' }),
      );
    });

    test('requires a removal reason', async () => {
      const response = await request(app)
        .patch(`/api/v1/admin/media/posts/${mockJobId}/moderation`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ removed: true });

      expect(response.status).toBe(400);
    });

    test('only restores posts removed through moderation', async () => {
      mockPostRepository.findByIdForAdmin
        .mockResolvedValueOnce({
          _id: mockJobId,
          deletedAt: new Date(),
          moderationStatus: 'removed',
        })
        .mockResolvedValueOnce({
          _id: mockJobId,
          deletedAt: new Date(),
          moderationStatus: null,
        });
      mockPostRepository.setModerationStatus.mockResolvedValue({
        _id: mockJobId,
        deletedAt: null,
        moderationStatus: 'restored',
      });
      mockAuditLogRepository.create.mockResolvedValue({ _id: mockReportId });

      const restoreResponse = await request(app)
        .patch(`/api/v1/admin/media/posts/${mockJobId}/moderation`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ removed: false });
      const ownerDeletedResponse = await request(app)
        .patch(`/api/v1/admin/media/posts/${mockJobId}/moderation`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ removed: false });

      expect(restoreResponse.status).toBe(200);
      expect(ownerDeletedResponse.status).toBe(409);
      expect(mockPostRepository.setModerationStatus).toHaveBeenCalledTimes(1);
    });
  });

  describe('Grouped Report Cases', () => {
    test('lists grouped cases', async () => {
      mockReportRepository.findCases.mockResolvedValue({
        items: [{
          targetType: 'post',
          targetId: mockJobId,
          targetTitle: 'Community post',
          reportCount: 3,
          reasons: ['spam'],
          caseStatus: 'pending',
        }],
        total: 1,
      });

      const response = await request(app)
        .get('/api/v1/admin/reports/cases?targetType=post&minReports=2')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].reportCount).toBe(3);
      expect(mockReportRepository.findCases).toHaveBeenCalledWith(
        expect.objectContaining({ targetType: 'post', minReports: 2 }),
      );
    });

    test('records an explicit case decision and updates all reports', async () => {
      const openCase = {
        targetType: 'post',
        targetId: mockJobId,
        owner: { _id: mockUserId },
        reports: [],
        reportCount: 3,
        caseStatus: 'pending',
        meta: { page: 1, limit: 1, total: 2, totalPages: 2 },
      };
      mockReportRepository.findCaseDetails
        .mockResolvedValueOnce(openCase)
        .mockResolvedValueOnce({ ...openCase, caseStatus: 'resolved' });
      mockReportRepository.updateCaseReports.mockResolvedValue({ modifiedCount: 2 });
      mockAuditLogRepository.create.mockResolvedValue({ _id: mockReportId });

      const response = await request(app)
        .patch(`/api/v1/admin/reports/cases/post/${mockJobId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'resolved',
          action: 'none',
          resolution: 'Reviewed and documented the decision.',
        });

      expect(response.status).toBe(200);
      expect(response.body.data.caseStatus).toBe('resolved');
      expect(mockReportRepository.updateCaseReports).toHaveBeenCalledWith(
        'post',
        mockJobId,
        expect.objectContaining({ status: 'resolved', reviewedBy: mockAdminId }),
      );
      expect(mockAuditLogRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'REPORT_CASE_MODERATED' }),
      );
    });

    test('does not allow regular users to access grouped cases', async () => {
      const response = await request(app)
        .get('/api/v1/admin/reports/cases')
        .set('Authorization', `Bearer ${regularToken}`);

      expect(response.status).toBe(403);
    });
  });

  describe('Advertisement Management', () => {
    test('returns schedule and peak availability for every placement', async () => {
      mockSystemSettingRepository.findByKey.mockImplementation(async (key) => (
        key === 'advertisement_package_prices'
          ? { key, value: { prices: adPrices, capacities: adCapacities } }
          : null
      ));
      mockAdvertisementRepository.findSchedules.mockResolvedValue([]);

      const response = await request(app)
        .get('/api/v1/admin/advertisements/schedule')
        .query({
          startDate: '2027-01-01T00:00:00.000Z',
          endDate: '2027-02-01T00:00:00.000Z',
        })
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.meta.placements).toHaveLength(3);
      expect(response.body.meta.placements[0]).toMatchObject({
        configured: true,
        peakOccupancy: 0,
        remainingCapacity: 1,
      });
    });

    test('POST /api/v1/admin/advertisements/:id/activate activates ad', async () => {
      mockSystemSettingRepository.findByKey.mockImplementation(async (key) => (
        key === 'advertisement_package_prices'
          ? { key, value: { prices: adPrices, capacities: adCapacities } }
          : null
      ));
      mockAdvertisementRepository.findById.mockResolvedValue({
        _id: mockAdId,
        status: 'pending_approval',
        paymentStatus: 'verified',
        placement: 'feed',
        startDate: new Date(Date.now() - 86400000),
        endDate: new Date(Date.now() + 86400000 * 5),
      });
      mockAdvertisementRepository.updateById.mockResolvedValue({
        _id: mockAdId,
        status: 'active',
      });

      const response = await request(app)
        .post(`/api/v1/admin/advertisements/${mockAdId}/activate`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('active');
    });

    test('POST /api/v1/admin/advertisements/:id/reject rejects ad', async () => {
      mockAdvertisementRepository.findById.mockResolvedValue({
        _id: mockAdId,
        status: 'pending_approval',
        paymentStatus: 'verified',
      });
      mockAdvertisementRepository.updateById.mockResolvedValue({
        _id: mockAdId,
        status: 'rejected',
      });

      const response = await request(app)
        .post(`/api/v1/admin/advertisements/${mockAdId}/reject`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('rejected');
    });
  });

  describe('System Settings', () => {
    test('POST /api/v1/admin/settings creates a system setting with 201', async () => {
      mockSystemSettingRepository.findByKey.mockResolvedValue(null);
      mockSystemSettingRepository.create.mockResolvedValue({
        key: 'site_maintenance',
        value: false,
      });

      const response = await request(app)
        .post('/api/v1/admin/settings')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          key: 'site_maintenance',
          value: false,
          description: 'Enable site maintenance mode',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.key).toBe('site_maintenance');
    });

    test('GET /api/v1/admin/settings lists settings', async () => {
      mockSystemSettingRepository.findAll.mockResolvedValue({
        items: [{ key: 'site_maintenance', value: false }],
        total: 1,
        page: 1,
        limit: 20,
      });

      const response = await request(app)
        .get('/api/v1/admin/settings')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
    });

    test('GET /api/v1/admin/settings/:key retrieves setting by key', async () => {
      mockSystemSettingRepository.findByKey.mockResolvedValue({
        key: 'site_maintenance',
        value: false,
      });

      const response = await request(app)
        .get('/api/v1/admin/settings/site_maintenance')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.key).toBe('site_maintenance');
    });

    test('PATCH /api/v1/admin/settings/:key updates setting', async () => {
      mockSystemSettingRepository.findByKey.mockResolvedValue({
        key: 'site_maintenance',
        value: false,
      });
      mockSystemSettingRepository.updateByKey.mockResolvedValue({
        key: 'site_maintenance',
        value: true,
      });

      const response = await request(app)
        .patch('/api/v1/admin/settings/site_maintenance')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ value: true });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.value).toBe(true);
    });

    test('PUT /api/v1/admin/settings/:key creates a missing setting', async () => {
      mockSystemSettingRepository.upsertByKey.mockResolvedValue({
        key: 'maintenance_mode',
        value: true,
        description: 'Show the maintenance banner',
      });

      const response = await request(app)
        .put('/api/v1/admin/settings/maintenance_mode')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ value: true, description: 'Show the maintenance banner' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.key).toBe('maintenance_mode');
      expect(mockSystemSettingRepository.upsertByKey).toHaveBeenCalledWith(
        'maintenance_mode',
        expect.objectContaining({ value: true }),
      );
    });

    test('DELETE /api/v1/admin/settings/:key deletes setting', async () => {
      mockSystemSettingRepository.findByKey.mockResolvedValue({
        key: 'site_maintenance',
        value: false,
      });
      mockSystemSettingRepository.deleteByKey.mockResolvedValue({
        key: 'site_maintenance',
      });

      const response = await request(app)
        .delete('/api/v1/admin/settings/site_maintenance')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.deleted).toBe(true);
    });
  });
});
