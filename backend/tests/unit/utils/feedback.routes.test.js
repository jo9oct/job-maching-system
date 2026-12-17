import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const userId = '507f1f77bcf86cd799439011';
const adminId = '507f1f77bcf86cd799439022';

const users = {
  [userId]: {
    _id: userId,
    firstName: 'Jamie',
    lastName: 'User',
    email: 'jamie@example.com',
    role: 'job_seeker',
    status: 'active',
    emailVerified: true,
    tokenVersion: 0,
  },
  [adminId]: {
    _id: adminId,
    firstName: 'Alex',
    lastName: 'Admin',
    email: 'admin@example.com',
    role: 'admin',
    status: 'active',
    emailVerified: true,
    tokenVersion: 0,
  },
};

const mockUserRepository = {
  findById: jest.fn(),
};

const mockFeedbackService = {
  submitFeedback: jest.fn(),
  listMine: jest.fn(),
  listAll: jest.fn(),
  updateAsAdmin: jest.fn(),
};

jest.unstable_mockModule('../../../src/repositories/user.repository.js', () => ({
  default: mockUserRepository,
}));

jest.unstable_mockModule('../../../src/services/feedback.service.js', () => ({
  default: mockFeedbackService,
}));

const { default: app } = await import('../../../src/app.js');
const { default: env } = await import('../../../src/config/env.js');

const createToken = (id, role) =>
  jwt.sign(
    { sub: id, role, tokenVersion: 0 },
    env.JWT_SECRET,
    {
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    },
  );

const userToken = createToken(userId, 'job_seeker');
const adminToken = createToken(adminId, 'admin');

const feedbackPayload = {
  category: 'feature_suggestion',
  subject: 'Add saved job alerts',
  message: 'Please let me receive alerts for saved job searches.',
};

const paginatedFeedback = {
  feedback: [],
  meta: {
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  },
};

describe('Feedback routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserRepository.findById.mockImplementation(async (id) => users[id.toString()] || null);
    mockFeedbackService.submitFeedback.mockResolvedValue({ _id: 'feedback-id' });
    mockFeedbackService.listMine.mockResolvedValue(paginatedFeedback);
    mockFeedbackService.listAll.mockResolvedValue(paginatedFeedback);
    mockFeedbackService.updateAsAdmin.mockResolvedValue({ _id: 'feedback-id' });
  });

  test('allows visitor feedback and rejects invalid fields', async () => {
    const response = await request(app)
      .post('/api/v1/feedback')
      .send(feedbackPayload)
      .expect(201);

    expect(response.body.success).toBe(true);
    expect(mockFeedbackService.submitFeedback).toHaveBeenCalledWith(null, feedbackPayload);

    await request(app)
      .post('/api/v1/feedback')
      .send({ ...feedbackPayload, category: 'other' })
      .expect(400);

    await request(app)
      .post('/api/v1/feedback')
      .send({ ...feedbackPayload, website: 'spam.example' })
      .expect(400);

    expect(mockFeedbackService.submitFeedback).toHaveBeenCalledTimes(1);
  });

  test('restricts feedback history to the authenticated submitter', async () => {
    const response = await request(app)
      .get('/api/v1/feedback/mine')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(mockFeedbackService.listMine).toHaveBeenCalledWith(userId, {
      page: 1,
      limit: 20,
    });

    await request(app)
      .get('/api/v1/feedback/mine')
      .expect(401);
  });

  test('restricts all-feedback listing and responses to administrators', async () => {
    await request(app)
      .get('/api/v1/feedback/admin')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);

    await request(app)
      .get('/api/v1/feedback/admin?status=pending&category=bug_report')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(mockFeedbackService.listAll).toHaveBeenCalledWith({
      category: 'bug_report',
      status: 'pending',
      page: 1,
      limit: 20,
    });

    await request(app)
      .patch('/api/v1/feedback/admin/507f1f77bcf86cd799439033')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'under_review', adminResponse: 'We are reviewing this.' })
      .expect(200);

    expect(mockFeedbackService.updateAsAdmin).toHaveBeenCalledWith(
      '507f1f77bcf86cd799439033',
      { status: 'under_review', adminResponse: 'We are reviewing this.' },
      adminId,
    );

    await request(app)
      .patch('/api/v1/feedback/admin/507f1f77bcf86cd799439033')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ status: 'resolved', adminResponse: 'Resolved.' })
      .expect(403);
  });
});
