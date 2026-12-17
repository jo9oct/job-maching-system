import { describe, expect, jest, test, beforeEach } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockUserId = '507f1f77bcf86cd799439011';
const mockReportId = '507f1f77bcf86cd799439022';
const mockTargetId = '507f1f77bcf86cd799439033';
const mockAdminId = '507f1f77bcf86cd799439044';

const mockUser = {
  _id: mockUserId,
  firstName: 'Reporter',
  lastName: 'User',
  email: 'reporter@example.com',
  role: 'job_seeker',
  status: 'active',
  emailVerified: true,
  tokenVersion: 0,
};

const mockAdminUser = {
  ...mockUser,
  _id: mockAdminId,
  email: 'admin@example.com',
  role: 'admin',
};

const mockReport = {
  _id: mockReportId,
  reporterId: mockUserId,
  reporter: mockUserId,
  targetType: 'post',
  type: 'post',
  targetId: mockTargetId,
  reason: 'spam',
  description: 'Repeated promotional messages without context.',
  priority: 'medium',
  status: 'pending',
  resolution: null,
  reviewedBy: null,
  reviewedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockUserRepository = {
  findById: jest.fn(),
  findAll: jest.fn(),
};

const mockPostRepository = {
  findById: jest.fn(),
  findCommentById: jest.fn(),
  removeReportedComment: jest.fn(),
};

const mockReportRepository = {
  create: jest.fn(),
  existsForReporterAndTarget: jest.fn(),
  findById: jest.fn(),
  findByReporter: jest.fn(),
  findAll: jest.fn(),
  findCases: jest.fn(),
  findCaseDetails: jest.fn(),
  updateById: jest.fn(),
  deleteById: jest.fn(),
  updateCaseReports: jest.fn(),
};

const mockAuditLogRepository = {
  create: jest.fn(),
};

const mockNotificationService = {
  createNotification: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/repositories/user.repository.js',
  () => ({ default: mockUserRepository }),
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
  '../../../src/repositories/auditLog.repository.js',
  () => ({ default: mockAuditLogRepository }),
);

jest.unstable_mockModule(
  '../../../src/services/notification.service.js',
  () => ({ default: mockNotificationService }),
);

const { default: app } = await import('../../../src/app.js');
const { default: env } = await import('../../../src/config/env.js');
const { default: Report } = await import('../../../src/models/Report.js');
const { default: reportService } = await import('../../../src/services/report.service.js');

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
  },
);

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

describe('Report Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserRepository.findById.mockImplementation((id) =>
      Promise.resolve(id.toString() === mockAdminId ? mockAdminUser : mockUser),
    );
    mockPostRepository.findById.mockResolvedValue({ _id: mockTargetId });
    mockReportRepository.existsForReporterAndTarget.mockResolvedValue(false);
    mockAuditLogRepository.create.mockResolvedValue({ _id: mockReportId });
    mockUserRepository.findAll.mockResolvedValue({ items: [] });
    mockPostRepository.findCommentById.mockResolvedValue({ _id: mockTargetId });
    mockPostRepository.removeReportedComment.mockResolvedValue({ _id: mockTargetId });
    mockNotificationService.createNotification.mockResolvedValue({ _id: mockReportId });
  });

  test('uses a sparse unique deduplication index for new reports', () => {
    const index = Report.schema.indexes().find(([, options]) =>
      options.name === 'uniq_reporter_content_report',
    );

    expect(index[0]).toEqual({ dedupeKey: 1 });
    expect(index[1]).toMatchObject({ unique: true, sparse: true });
  });

  describe('POST /api/v1/reports', () => {
    test('creates report with 201 Created', async () => {
      mockReportRepository.create.mockResolvedValue(mockReport);

      const response = await request(app)
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          targetType: 'post',
          targetId: mockTargetId,
          reason: 'spam',
          description: 'Repeated promotional messages without context.',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data._id).toBe(mockReportId);
      expect(mockReportRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          reporterId: mockUserId,
          dedupeKey: `${mockUserId}:post:${mockTargetId}`,
          urgentSafety: false,
        }),
      );
    });

    test('stores comment reports as their own content type', async () => {
      mockReportRepository.create.mockResolvedValue({
        ...mockReport,
        targetType: 'comment',
        type: 'comment',
      });

      const response = await request(app)
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          targetType: 'comment',
          targetId: mockTargetId,
          reason: 'harassment',
        });

      expect(response.status).toBe(201);
      expect(mockPostRepository.findCommentById).toHaveBeenCalledWith(mockTargetId);
      expect(mockReportRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          targetType: 'comment',
          dedupeKey: `${mockUserId}:comment:${mockTargetId}`,
        }),
      );
    });

    test('routes serious threat reports to active admins immediately', async () => {
      mockUserRepository.findAll.mockResolvedValue({
        items: [{ _id: mockAdminId }],
      });
      mockReportRepository.create.mockResolvedValue({
        ...mockReport,
        urgentSafety: true,
        reason: 'serious_threat',
      });

      const response = await request(app)
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          targetType: 'post',
          targetId: mockTargetId,
          reason: 'serious_threat',
          description: 'The post contains a direct threat to harm someone.',
        });

      expect(response.status).toBe(201);
      expect(mockReportRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          urgentSafety: true,
          status: 'pending',
        }),
      );
      expect(mockNotificationService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientId: mockAdminId,
          title: 'Urgent safety report',
          data: expect.objectContaining({ urgentSafety: true }),
        }),
      );
    });

    test('requires details for serious threat reports', async () => {
      const response = await request(app)
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          targetType: 'post',
          targetId: mockTargetId,
          reason: 'serious_threat',
          description: 'Threat',
        });

      expect(response.status).toBe(400);
      expect(mockReportRepository.create).not.toHaveBeenCalled();
    });

    test('rejects duplicate reports from the same user for the same content', async () => {
      mockReportRepository.existsForReporterAndTarget.mockResolvedValue(true);

      const response = await request(app)
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          targetType: 'post',
          targetId: mockTargetId,
          reason: 'spam',
        });

      expect(response.status).toBe(409);
      expect(mockReportRepository.create).not.toHaveBeenCalled();
    });

    test.each([
      [1, 'low'],
      [2, 'low'],
      [3, 'normal'],
      [4, 'normal'],
      [5, 'high'],
      [9, 'high'],
      [10, 'critical'],
    ])('assigns %s unique reports %s priority', async (reportCount, priority) => {
      mockReportRepository.findCases.mockResolvedValue({
        items: [{ targetType: 'post', targetId: mockTargetId, reportCount }],
        total: 1,
        page: 1,
        limit: 20,
      });

      const result = await reportService.listReportCases();
      expect(result.cases[0].priority).toBe(priority);
    });

    test('hides a non-urgent case with fewer than three unique reporters', async () => {
      mockReportRepository.findCaseDetails.mockResolvedValue({
        targetType: 'post',
        targetId: mockTargetId,
        reportCount: 2,
        isUrgent: false,
      });

      await expect(
        reportService.getReportCase('post', mockTargetId),
      ).rejects.toMatchObject({ statusCode: 404 });
    });

    test('allows admins to remove a reported comment through case moderation', async () => {
      mockReportRepository.findCaseDetails.mockResolvedValue({
        targetType: 'comment',
        targetId: mockTargetId,
        reportCount: 3,
        isUrgent: false,
        caseStatus: 'pending',
        reasons: ['harassment'],
        reports: [],
        meta: { page: 1, limit: 50, total: 3, totalPages: 1 },
      });
      mockReportRepository.updateCaseReports.mockResolvedValue({ modifiedCount: 3 });

      const response = await request(app)
        .patch(`/api/v1/admin/reports/cases/comment/${mockTargetId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'resolved',
          action: 'remove_content',
          resolution: 'Removed the threatening comment.',
        });

      expect(response.status).toBe(200);
      expect(mockPostRepository.removeReportedComment).toHaveBeenCalledWith(mockTargetId);
      expect(mockReportRepository.updateCaseReports).toHaveBeenCalledWith(
        'comment',
        mockTargetId,
        expect.objectContaining({ status: 'resolved' }),
      );
    });

    test('maps a concurrent duplicate-key conflict to 409', async () => {
      mockReportRepository.create.mockRejectedValue({ code: 11000 });

      const response = await request(app)
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          targetType: 'post',
          targetId: mockTargetId,
          reason: 'spam',
        });

      expect(response.status).toBe(409);
    });

    test('rejects creation when required fields are missing with 400', async () => {
      const response = await request(app)
        .post('/api/v1/reports')
        .set('Authorization', `Bearer ${authToken}`)
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/reports/mine', () => {
    test('returns user submitted reports with pagination meta', async () => {
      mockReportRepository.findByReporter.mockResolvedValue({
        items: [mockReport],
        total: 1,
        page: 1,
        limit: 20,
      });

      const response = await request(app)
        .get('/api/v1/reports/mine?page=1&limit=20')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.meta.page).toBe(1);
    });
  });

  describe('GET /api/v1/reports', () => {
    test('returns reports list for user', async () => {
      mockReportRepository.findByReporter.mockResolvedValue({
        items: [mockReport],
        total: 1,
        page: 1,
        limit: 20,
      });

      const response = await request(app)
        .get('/api/v1/reports')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
    });
  });

  describe('GET /api/v1/reports/:id', () => {
    test('returns single report by ID', async () => {
      mockReportRepository.findById.mockResolvedValue(mockReport);

      const response = await request(app)
        .get(`/api/v1/reports/${mockReportId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data._id).toBe(mockReportId);
    });

    test('returns 404 when report not found', async () => {
      mockReportRepository.findById.mockResolvedValue(null);

      const response = await request(app)
        .get(`/api/v1/reports/${mockReportId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });

  describe('PATCH /api/v1/reports/:id', () => {
    test('updates report details', async () => {
      mockReportRepository.findById.mockResolvedValue(mockReport);
      mockReportRepository.updateById.mockResolvedValue({
        ...mockReport,
        priority: 'high',
      });

      const response = await request(app)
        .patch(`/api/v1/reports/${mockReportId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ priority: 'high' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.priority).toBe('high');
    });

    test('rejects report updates from non-admin users', async () => {
      const response = await request(app)
        .patch(`/api/v1/reports/${mockReportId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ priority: 'high' });

      expect(response.status).toBe(403);
    });
  });

  describe('Workflow Actions', () => {
    test('POST /api/v1/reports/:id/review moves report to review', async () => {
      mockReportRepository.findById.mockResolvedValue(mockReport);
      mockReportRepository.updateById.mockResolvedValue({
        ...mockReport,
        status: 'reviewing',
      });

      const response = await request(app)
        .post(`/api/v1/reports/${mockReportId}/review`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('reviewing');
    });

    test('POST /api/v1/reports/:id/resolve resolves report', async () => {
      mockReportRepository.findById.mockResolvedValue(mockReport);
      mockReportRepository.updateById.mockResolvedValue({
        ...mockReport,
        status: 'resolved',
        resolution: 'Post was removed.',
      });

      const response = await request(app)
        .post(`/api/v1/reports/${mockReportId}/resolve`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ resolution: 'Post was removed.' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('resolved');
      expect(mockAuditLogRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'REPORT_RESOLVED' }),
      );
    });

    test('POST /api/v1/reports/:id/reject rejects report', async () => {
      mockReportRepository.findById.mockResolvedValue(mockReport);
      mockReportRepository.updateById.mockResolvedValue({
        ...mockReport,
        status: 'rejected',
        resolution: 'Content complies with policy.',
      });

      const response = await request(app)
        .post(`/api/v1/reports/${mockReportId}/reject`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ resolution: 'Content complies with policy.' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('rejected');
    });

    test('POST /api/v1/reports/:id/dismiss dismisses report', async () => {
      mockReportRepository.findById.mockResolvedValue(mockReport);
      mockReportRepository.updateById.mockResolvedValue({
        ...mockReport,
        status: 'dismissed',
        resolution: 'Duplicate report.',
      });

      const response = await request(app)
        .post(`/api/v1/reports/${mockReportId}/dismiss`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ resolution: 'Duplicate report.' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('dismissed');
    });

    test('DELETE /api/v1/reports/:id deletes pending report', async () => {
      mockReportRepository.findById.mockResolvedValue(mockReport);
      mockReportRepository.deleteById.mockResolvedValue(mockReport);

      const response = await request(app)
        .delete(`/api/v1/reports/${mockReportId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeNull();
    });
  });
});
