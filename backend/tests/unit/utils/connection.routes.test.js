import { describe, expect, jest, test, beforeEach } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockUserId = '507f1f77bcf86cd799439011';
const mockPartnerId = '507f1f77bcf86cd799439022';
const mockConnectionId = '507f1f77bcf86cd799439033';

const mockUser = {
  _id: mockUserId,
  firstName: 'Connection',
  lastName: 'User',
  email: 'connectionuser@example.com',
  role: 'job_seeker',
  status: 'active',
  emailVerified: true,
  tokenVersion: 0,
};

const mockConnection = {
  _id: mockConnectionId,
  requesterId: mockUserId,
  recipientId: mockPartnerId,
  requester: mockUserId,
  recipient: mockPartnerId,
  status: 'pending',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockUserRepository = {
  findById: jest.fn(),
  updateById: jest.fn(),
  findConnectionRecommendationCandidates: jest.fn(),
};

const mockJobSeekerProfileRepository = {
  findByUserId: jest.fn(),
  findByUserIds: jest.fn(),
};

const mockEmployerProfileRepository = {
  findByUserId: jest.fn(),
  findByUserIds: jest.fn(),
};

const mockConnectionRepository = {
  create: jest.fn(),
  findById: jest.fn(),
  findBetweenUsers: jest.fn(),
  findPendingRequest: jest.fn(),
  findByUser: jest.fn(),
  countByUser: jest.fn(),
  findRecommendationRelationshipIds: jest.fn(),
  findMutualConnectionCounts: jest.fn(),
  updateById: jest.fn(),
  deleteById: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/repositories/user.repository.js',
  () => ({ default: mockUserRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/jobSeekerProfile.repository.js',
  () => ({ default: mockJobSeekerProfileRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/employerProfile.repository.js',
  () => ({ default: mockEmployerProfileRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/connection.repository.js',
  () => ({ default: mockConnectionRepository }),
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
  },
);

describe('Connection Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserRepository.findById.mockResolvedValue(mockUser);
  });

  describe('GET /api/v1/connections', () => {
    test('returns user connections with pagination', async () => {
      mockConnectionRepository.findByUser.mockResolvedValue([mockConnection]);
      mockConnectionRepository.countByUser.mockResolvedValue(1);

      const response = await request(app)
        .get('/api/v1/connections?page=1&limit=10&status=pending')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.connections).toHaveLength(1);
      expect(response.body.meta.pagination.total).toBe(1);
    });
  });

  describe('GET /api/v1/connections/recommendations', () => {
    test('returns relevance-ranked users with mutual counts and pagination', async () => {
      const candidateId = '507f1f77bcf86cd799439044';
      const friendId = '507f1f77bcf86cd799439055';
      const pendingId = '507f1f77bcf86cd799439066';
      const dismissedId = '507f1f77bcf86cd799439077';
      const lowerRankedId = '507f1f77bcf86cd799439099';
      mockUserRepository.findById.mockResolvedValue({
        ...mockUser,
        roles: ['job_seeker'],
        dismissedConnectionRecommendations: [dismissedId],
      });
      mockConnectionRepository.findRecommendationRelationshipIds.mockResolvedValue({
        excludedIds: [pendingId],
        acceptedIds: [friendId],
      });
      mockUserRepository.findConnectionRecommendationCandidates.mockResolvedValue([
        {
          _id: lowerRankedId,
          firstName: 'Grace',
          lastName: 'Hopper',
          role: 'job_seeker',
          roles: ['job_seeker'],
          lastLogin: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000),
        },
        {
          _id: candidateId,
          firstName: 'Ada',
          lastName: 'Lovelace',
          role: 'employer',
          roles: ['employer'],
          headline: 'Recruiter',
          lastLogin: new Date(),
        },
      ]);
      mockJobSeekerProfileRepository.findByUserId.mockResolvedValue(null);
      mockEmployerProfileRepository.findByUserId.mockResolvedValue(null);
      mockJobSeekerProfileRepository.findByUserIds.mockResolvedValue([
        { userId: lowerRankedId, skills: [], interests: [], education: [] },
      ]);
      mockEmployerProfileRepository.findByUserIds.mockResolvedValue([
        { userId: candidateId, companyName: 'Analytical Engines', industry: 'Technology' },
      ]);
      mockConnectionRepository.findMutualConnectionCounts.mockResolvedValue([
        { _id: candidateId, mutualCount: 2 },
      ]);

      const response = await request(app)
        .get('/api/v1/connections/recommendations?page=1&limit=1')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.recommendations[0]).toMatchObject({
        userId: candidateId,
        mutualConnections: 2,
        company: 'Analytical Engines',
      });
      expect(response.body.meta.pagination).toMatchObject({
        page: 1,
        limit: 1,
        total: 2,
      });
      expect(mockUserRepository.findConnectionRecommendationCandidates).toHaveBeenCalledWith(
        expect.objectContaining({
          excludeIds: expect.arrayContaining([mockUserId, pendingId, dismissedId]),
        }),
      );
      expect(mockConnectionRepository.findMutualConnectionCounts).toHaveBeenCalledWith(
        [friendId],
        [lowerRankedId, candidateId],
      );
    });
  });

  describe('POST /api/v1/connections/recommendations/:userId/dismiss', () => {
    test('persists dismissal for the current user', async () => {
      mockUserRepository.updateById.mockResolvedValue(mockUser);
      const targetUserId = '507f1f77bcf86cd799439088';

      const response = await request(app)
        .post(`/api/v1/connections/recommendations/${targetUserId}/dismiss`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.dismissedUserId).toBe(targetUserId);
      expect(mockUserRepository.updateById).toHaveBeenCalledWith(mockUserId, {
        $addToSet: { dismissedConnectionRecommendations: targetUserId },
      });
    });
  });

  describe('POST /api/v1/connections', () => {
    test('sends connection request via body { recipientId } with 201', async () => {
      mockConnectionRepository.findBetweenUsers.mockResolvedValue(null);
      mockConnectionRepository.create.mockResolvedValue(mockConnection);

      const response = await request(app)
        .post('/api/v1/connections')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ recipientId: mockPartnerId });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.connection._id).toBe(mockConnectionId);
    });

    test('rejects connection request to self with 400', async () => {
      const response = await request(app)
        .post('/api/v1/connections')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ recipientId: mockUserId });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/connections/status/:userId', () => {
    test('returns status none when no connection exists', async () => {
      mockConnectionRepository.findBetweenUsers.mockResolvedValue(null);

      const response = await request(app)
        .get(`/api/v1/connections/status/${mockPartnerId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('none');
      expect(response.body.data.connected).toBe(false);
    });

    test('returns status pending_sent when requester is caller', async () => {
      mockConnectionRepository.findBetweenUsers.mockResolvedValue(mockConnection);

      const response = await request(app)
        .get(`/api/v1/connections/status/${mockPartnerId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('pending_sent');
    });
  });

  describe('GET /api/v1/connections/:connectionId', () => {
    test('returns connection details when caller is participant', async () => {
      mockConnectionRepository.findById.mockResolvedValue(mockConnection);

      const response = await request(app)
        .get(`/api/v1/connections/${mockConnectionId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.connection._id).toBe(mockConnectionId);
    });

    test('returns 404 when connection does not exist', async () => {
      mockConnectionRepository.findById.mockResolvedValue(null);

      const response = await request(app)
        .get(`/api/v1/connections/${mockConnectionId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });

  describe('PATCH / POST /api/v1/connections/:connectionId/accept', () => {
    test('accepts connection request with PATCH when caller is recipient', async () => {
      const incomingConnection = {
        ...mockConnection,
        recipientId: mockUserId,
        recipient: mockUserId,
        requesterId: mockPartnerId,
        requester: mockPartnerId,
      };
      mockConnectionRepository.findById.mockResolvedValue(incomingConnection);
      mockConnectionRepository.updateById.mockResolvedValue({
        ...incomingConnection,
        status: 'accepted',
      });

      const response = await request(app)
        .patch(`/api/v1/connections/${mockConnectionId}/accept`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.connection.status).toBe('accepted');
    });

    test('accepts connection request with POST when caller is recipient', async () => {
      const incomingConnection = {
        ...mockConnection,
        recipientId: mockUserId,
        recipient: mockUserId,
        requesterId: mockPartnerId,
        requester: mockPartnerId,
      };
      mockConnectionRepository.findById.mockResolvedValue(incomingConnection);
      mockConnectionRepository.updateById.mockResolvedValue({
        ...incomingConnection,
        status: 'accepted',
      });

      const response = await request(app)
        .post(`/api/v1/connections/${mockConnectionId}/accept`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('PATCH / POST /api/v1/connections/:connectionId/reject', () => {
    test('rejects connection request with PATCH when caller is recipient', async () => {
      const incomingConnection = {
        ...mockConnection,
        recipientId: mockUserId,
        recipient: mockUserId,
        requesterId: mockPartnerId,
        requester: mockPartnerId,
      };
      mockConnectionRepository.findById.mockResolvedValue(incomingConnection);
      mockConnectionRepository.updateById.mockResolvedValue({
        ...incomingConnection,
        status: 'rejected',
      });

      const response = await request(app)
        .patch(`/api/v1/connections/${mockConnectionId}/reject`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.connection.status).toBe('rejected');
    });
  });

  describe('PATCH / POST /api/v1/connections/:connectionId/cancel', () => {
    test('cancels connection request with PATCH when caller is requester', async () => {
      mockConnectionRepository.findById.mockResolvedValue(mockConnection);
      mockConnectionRepository.updateById.mockResolvedValue({
        ...mockConnection,
        status: 'cancelled',
      });

      const response = await request(app)
        .patch(`/api/v1/connections/${mockConnectionId}/cancel`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.connection.status).toBe('cancelled');
    });
  });

  describe('DELETE /api/v1/connections/:connectionId', () => {
    test('removes connection when caller is participant', async () => {
      mockConnectionRepository.findById.mockResolvedValue(mockConnection);
      mockConnectionRepository.deleteById.mockResolvedValue(mockConnection);

      const response = await request(app)
        .delete(`/api/v1/connections/${mockConnectionId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });
});
