import { describe, expect, jest, test, beforeEach } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockUserId = '507f1f77bcf86cd799439011';
const mockOtherUserId = '507f1f77bcf86cd799439022';
const mockNotificationId = '507f1f77bcf86cd799439033';

const mockUser = {
  _id: mockUserId,
  firstName: 'Notification',
  lastName: 'User',
  email: 'notifuser@example.com',
  role: 'job_seeker',
  status: 'active',
  emailVerified: true,
  tokenVersion: 0,
};

const mockNotification = {
  _id: mockNotificationId,
  recipientId: mockUserId,
  user: mockUserId,
  senderId: mockOtherUserId,
  type: 'connection_request',
  title: 'New Connection Request',
  message: 'John Doe sent you a connection request.',
  readAt: null,
  isRead: false,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockUserRepository = {
  findById: jest.fn(),
};

const mockNotificationRepository = {
  create: jest.fn(),
  findById: jest.fn(),
  findByUser: jest.fn(),
  countByUser: jest.fn(),
  countUnread: jest.fn(),
  markAsRead: jest.fn(),
  markAllAsRead: jest.fn(),
  deleteById: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/repositories/user.repository.js',
  () => ({ default: mockUserRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/notification.repository.js',
  () => ({ default: mockNotificationRepository }),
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

describe('Notification Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserRepository.findById.mockResolvedValue(mockUser);
  });

  describe('GET /api/v1/notifications', () => {
    test('returns list of notifications with pagination meta', async () => {
      mockNotificationRepository.findByUser.mockResolvedValue([mockNotification]);
      mockNotificationRepository.countByUser.mockResolvedValue(1);

      const response = await request(app)
        .get('/api/v1/notifications?page=1&limit=10')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data[0]._id).toBe(mockNotificationId);
      expect(response.body.meta.page).toBe(1);
    });

    test('supports unreadOnly filter parameter', async () => {
      mockNotificationRepository.findByUser.mockResolvedValue([]);
      mockNotificationRepository.countByUser.mockResolvedValue(0);

      const response = await request(app)
        .get('/api/v1/notifications?unreadOnly=true')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(mockNotificationRepository.findByUser).toHaveBeenCalledWith(
        mockUserId,
        expect.objectContaining({ unreadOnly: true }),
      );
    });
  });

  describe('POST /api/v1/notifications', () => {
    test('creates a notification with 201 Created', async () => {
      mockNotificationRepository.create.mockResolvedValue({
        ...mockNotification,
        title: 'Custom Title',
      });

      const response = await request(app)
        .post('/api/v1/notifications')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          recipientId: mockUserId,
          type: 'general',
          title: 'Custom Title',
          message: 'This is a test notification.',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe('Custom Title');
    });

    test('validates required fields and returns 400 when missing', async () => {
      const response = await request(app)
        .post('/api/v1/notifications')
        .set('Authorization', `Bearer ${authToken}`)
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/notifications/unread-count', () => {
    test('returns count of unread notifications', async () => {
      mockNotificationRepository.countUnread.mockResolvedValue(3);

      const response = await request(app)
        .get('/api/v1/notifications/unread-count')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.unreadCount).toBe(3);
    });
  });

  describe('PATCH /api/v1/notifications/read-all', () => {
    test('marks all notifications as read', async () => {
      mockNotificationRepository.markAllAsRead.mockResolvedValue({
        matchedCount: 2,
        modifiedCount: 2,
      });

      const response = await request(app)
        .patch('/api/v1/notifications/read-all')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.modifiedCount).toBe(2);
    });
  });

  describe('GET /api/v1/notifications/:notificationId', () => {
    test('returns single notification by id', async () => {
      mockNotificationRepository.findById.mockResolvedValue(mockNotification);

      const response = await request(app)
        .get(`/api/v1/notifications/${mockNotificationId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data._id).toBe(mockNotificationId);
    });

    test('returns 404 when notification does not exist', async () => {
      mockNotificationRepository.findById.mockResolvedValue(null);

      const response = await request(app)
        .get(`/api/v1/notifications/${mockNotificationId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });

  describe('PATCH /api/v1/notifications/:notificationId/read', () => {
    test('marks notification as read', async () => {
      mockNotificationRepository.findById.mockResolvedValue(mockNotification);
      mockNotificationRepository.markAsRead.mockResolvedValue({
        ...mockNotification,
        readAt: new Date(),
        isRead: true,
      });

      const response = await request(app)
        .patch(`/api/v1/notifications/${mockNotificationId}/read`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.readAt).toBeDefined();
    });
  });

  describe('DELETE /api/v1/notifications/:notificationId', () => {
    test('deletes notification when caller is recipient', async () => {
      mockNotificationRepository.findById.mockResolvedValue(mockNotification);
      mockNotificationRepository.deleteById.mockResolvedValue(mockNotification);

      const response = await request(app)
        .delete(`/api/v1/notifications/${mockNotificationId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeNull();
    });
  });
});
