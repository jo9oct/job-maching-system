import { describe, expect, jest, test, beforeEach } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockUserId = '507f1f77bcf86cd799439011';
const mockPartnerId = '507f1f77bcf86cd799439022';
const mockMessageId = '507f1f77bcf86cd799439033';

const mockUser = {
  _id: mockUserId,
  firstName: 'Message',
  lastName: 'User',
  email: 'messageuser@example.com',
  role: 'job_seeker',
  status: 'active',
  emailVerified: true,
  tokenVersion: 0,
};

const mockMessage = {
  _id: mockMessageId,
  senderId: mockUserId,
  recipientId: mockPartnerId,
  sender: mockUserId,
  recipient: mockPartnerId,
  content: 'Hello there!',
  messageType: 'text',
  readAt: null,
  deletedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockUserRepository = {
  findById: jest.fn(),
};

const mockMessageRepository = {
  create: jest.fn(),
  findById: jest.fn(),
  updateAttachment: jest.fn(),
  findConversation: jest.fn(),
  countConversation: jest.fn(),
  findByRecipient: jest.fn(),
  countByRecipient: jest.fn(),
  countUnread: jest.fn(),
  findConversationsList: jest.fn(),
  markAsRead: jest.fn(),
  markConversationAsRead: jest.fn(),
  markConversationAsUnread: jest.fn(),
  deleteConversationForUser: jest.fn(),
  deleteById: jest.fn(),
};

const mockConnectionService = {
  areUsersConnected: jest.fn(),
};

const mockConnectionRepository = {
  findBetweenUsers: jest.fn(),
  create: jest.fn(),
};

const mockCloudinaryProvider = {
  uploadBuffer: jest.fn(),
};

const mockPlatformSettingsService = {
  getMaxMessageAttachmentSizeBytes: jest.fn(),
};

const mockFeatureAccessService = {
  getAccess: jest.fn().mockResolvedValue({
    plan: 'free',
    features: {},
    limits: { attachmentsPerPeriod: 2, maxAttachmentSizeMb: 5 },
    usage: { periodStartsAt: new Date().toISOString() },
  }),
  consumeLimit: jest.fn().mockResolvedValue({ used: 1, remaining: 1 }),
  releaseLimit: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/repositories/user.repository.js',
  () => ({ default: mockUserRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/message.repository.js',
  () => ({ default: mockMessageRepository }),
);

jest.unstable_mockModule(
  '../../../src/services/connection.service.js',
  () => ({ default: mockConnectionService }),
);

jest.unstable_mockModule(
  '../../../src/repositories/connection.repository.js',
  () => ({ default: mockConnectionRepository }),
);

jest.unstable_mockModule(
  '../../../src/providers/cloudinary.provider.js',
  () => ({ default: mockCloudinaryProvider }),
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

describe('Message Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserRepository.findById.mockResolvedValue(mockUser);
    mockConnectionService.areUsersConnected.mockResolvedValue(true);
    mockPlatformSettingsService.getMaxMessageAttachmentSizeBytes.mockResolvedValue(10 * 1024 * 1024);
    mockFeatureAccessService.getAccess.mockResolvedValue({
      plan: 'free',
      features: {},
      limits: { attachmentsPerPeriod: 2, maxAttachmentSizeMb: 5 },
      usage: { periodStartsAt: new Date().toISOString() },
    });
    mockConnectionRepository.findBetweenUsers.mockResolvedValue(null);
    mockConnectionRepository.create.mockResolvedValue({});
    mockCloudinaryProvider.uploadBuffer.mockResolvedValue({
      public_id: 'migrated-inline-pdf',
      secure_url: `https://res.cloudinary.com/${env.cloudinary.cloudName || 'demo'}/image/upload/v1/migrated-inline-pdf.pdf`,
    });
  });

  describe('GET /api/v1/messages/inbox', () => {
    test('returns inbox messages and unread count', async () => {
      mockMessageRepository.findByRecipient.mockResolvedValue([mockMessage]);
      mockMessageRepository.countByRecipient.mockResolvedValue(1);
      mockMessageRepository.countUnread.mockResolvedValue(1);

      const response = await request(app)
        .get('/api/v1/messages/inbox?page=1&limit=10')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.messages).toHaveLength(1);
      expect(response.body.data.unreadCount).toBe(1);
      expect(response.body.meta.pagination.total).toBe(1);
    });
  });

  describe('GET /api/v1/messages/conversations', () => {
    test('returns conversations list', async () => {
      mockMessageRepository.findConversationsList.mockResolvedValue([
        {
          partnerId: mockPartnerId,
          lastMessage: mockMessage,
          unreadCount: 1,
          totalMessages: 5,
        },
      ]);

      const response = await request(app)
        .get('/api/v1/messages/conversations')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.conversations).toHaveLength(1);
    });
  });

  describe('GET /api/v1/messages/unread-count', () => {
    test('returns unread messages count', async () => {
      mockMessageRepository.countUnread.mockResolvedValue(3);

      const response = await request(app)
        .get('/api/v1/messages/unread-count')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.unreadCount).toBe(3);
    });
  });

  describe('POST /api/v1/messages', () => {
    test('sends a message to connected recipient', async () => {
      mockMessageRepository.create.mockResolvedValue(mockMessage);

      const response = await request(app)
        .post('/api/v1/messages')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          recipientId: mockPartnerId,
          content: 'Hello there!',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.message.content).toBe('Hello there!');
    });

    test('rejects a message attachment above the configured limit', async () => {
      const response = await request(app)
        .post('/api/v1/messages')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          recipientId: mockPartnerId,
          content: 'Please see this file.',
          attachment: {
            url: 'https://res.cloudinary.com/demo/raw/upload/file.pdf',
            name: 'file.pdf',
            mimeType: 'application/pdf',
            size: 11 * 1024 * 1024,
          },
        });

      expect(response.status).toBe(413);
      expect(response.body.message).toMatch(/attachment exceeds/i);
      expect(mockMessageRepository.create).not.toHaveBeenCalled();
    });

    test('sends a message and creates a connection for a new conversation', async () => {
      mockConnectionService.areUsersConnected.mockResolvedValue(false);
      mockMessageRepository.create.mockResolvedValue(mockMessage);

      const response = await request(app)
        .post('/api/v1/messages')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          recipientId: mockPartnerId,
          content: 'Hello there!',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(mockConnectionRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          requesterId: mockUserId,
          recipientId: mockPartnerId,
          status: 'accepted',
        }),
      );
    });

    test('sends a reply linked to a message in the same conversation', async () => {
      mockMessageRepository.findById.mockResolvedValue(mockMessage);
      mockMessageRepository.create.mockResolvedValue({
        ...mockMessage,
        replyTo: mockMessageId,
      });

      const response = await request(app)
        .post('/api/v1/messages')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          recipientId: mockPartnerId,
          content: 'Thanks!',
          replyToId: mockMessageId,
        });

      expect(response.status).toBe(201);
      expect(mockMessageRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ replyTo: mockMessageId }),
      );
    });

    test('rejects replies to messages outside the conversation', async () => {
      mockMessageRepository.findById.mockResolvedValue({
        ...mockMessage,
        recipientId: '507f1f77bcf86cd799439044',
        recipient: '507f1f77bcf86cd799439044',
      });

      const response = await request(app)
        .post('/api/v1/messages')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          recipientId: mockPartnerId,
          content: 'Thanks!',
          replyToId: mockMessageId,
        });

      expect(response.status).toBe(400);
      expect(mockMessageRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/v1/messages/conversation/:userId', () => {
    test('returns conversation with connected partner', async () => {
      mockMessageRepository.findConversation.mockResolvedValue([mockMessage]);
      mockMessageRepository.countConversation.mockResolvedValue(1);

      const response = await request(app)
        .get(`/api/v1/messages/conversation/${mockPartnerId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.messages).toHaveLength(1);
    });
  });

  describe('GET /api/v1/messages/:messageId/attachment', () => {
    test('serves an authorized PDF with inline content disposition', async () => {
      const originalFetch = globalThis.fetch;
      const pdfBytes = Buffer.from('%PDF-1.7\nsample PDF');
      globalThis.fetch = jest.fn().mockResolvedValue(
        new Response(pdfBytes, {
          status: 200,
          headers: { 'content-type': 'application/pdf' },
        }),
      );
      mockMessageRepository.findById.mockResolvedValue({
        ...mockMessage,
        attachment: {
          url: `https://res.cloudinary.com/${env.cloudinary.cloudName || 'demo'}/raw/upload/v1/report.pdf`,
          name: 'report.pdf',
          mimeType: 'application/pdf',
        },
      });

      try {
        const response = await request(app)
          .get(`/api/v1/messages/${mockMessageId}/attachment`)
          .set('Authorization', `Bearer ${authToken}`);

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('application/pdf');
        expect(response.headers['content-disposition']).toContain('inline');
        expect(Buffer.isBuffer(response.body)).toBe(true);
        expect(response.body).toEqual(pdfBytes);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    test('detects and serves a PDF when attachment metadata is generic', async () => {
      const originalFetch = globalThis.fetch;
      const pdfBytes = Buffer.from('%PDF-1.7\nsample PDF');
      globalThis.fetch = jest.fn().mockResolvedValue(
        new Response(pdfBytes, {
          status: 200,
          headers: { 'content-type': 'application/octet-stream' },
        }),
      );
      mockMessageRepository.findById.mockResolvedValue({
        ...mockMessage,
        attachment: {
          url: `https://res.cloudinary.com/${env.cloudinary.cloudName || 'demo'}/raw/upload/v1/vax4agf4ifxyf3kttoyf`,
          name: 'vax4agf4ifxyf3kttoyf',
          mimeType: 'application/octet-stream',
        },
      });

      try {
        const response = await request(app)
          .get(`/api/v1/messages/${mockMessageId}/attachment`)
          .set('Authorization', `Bearer ${authToken}`);

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('application/pdf');
        expect(response.headers['content-disposition']).toContain('inline');
        expect(response.body).toEqual(pdfBytes);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    test('serves downloads with attachment disposition', async () => {
      const originalFetch = globalThis.fetch;
      const pdfBytes = Buffer.from('%PDF-1.7\nsample PDF');
      globalThis.fetch = jest.fn().mockResolvedValue(
        new Response(pdfBytes, {
          status: 200,
          headers: { 'content-type': 'application/pdf' },
        }),
      );
      mockMessageRepository.findById.mockResolvedValue({
        ...mockMessage,
        attachment: {
          url: `https://res.cloudinary.com/${env.cloudinary.cloudName || 'demo'}/raw/upload/v1/report.pdf`,
          name: 'report.pdf',
          mimeType: 'application/pdf',
        },
      });

      try {
        const response = await request(app)
          .get(`/api/v1/messages/${mockMessageId}/attachment?download=true`)
          .set('Authorization', `Bearer ${authToken}`);

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('application/octet-stream');
        expect(response.headers['content-disposition']).toContain('attachment');
        expect(response.body).toEqual(pdfBytes);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('GET /api/v1/messages/:messageId/attachment/view-url', () => {
    test('migrates a legacy raw PDF and returns its inline Cloudinary URL', async () => {
      const originalFetch = globalThis.fetch;
      const pdfBytes = Buffer.from('%PDF-1.7\nsample PDF');
      globalThis.fetch = jest.fn().mockResolvedValue(
        new Response(pdfBytes, {
          status: 200,
          headers: { 'content-type': 'application/pdf' },
        }),
      );
      mockMessageRepository.findById.mockResolvedValue({
        ...mockMessage,
        attachment: {
          url: `https://res.cloudinary.com/${env.cloudinary.cloudName || 'demo'}/raw/upload/v1/report.pdf`,
          publicId: 'legacy-raw-pdf',
          name: 'report.pdf',
          mimeType: 'application/pdf',
        },
      });
      mockMessageRepository.updateAttachment.mockResolvedValue({
        ...mockMessage,
        attachment: {
          publicId: 'migrated-inline-pdf',
          name: 'report.pdf',
          mimeType: 'application/pdf',
        },
      });

      try {
        const response = await request(app)
          .get(`/api/v1/messages/${mockMessageId}/attachment/view-url`)
          .set('Authorization', `Bearer ${authToken}`);

        expect(response.status).toBe(200);
        expect(response.body.data.url).toBe(
          `https://res.cloudinary.com/${env.cloudinary.cloudName || 'demo'}/image/upload/fl_inline/v1/migrated-inline-pdf.pdf`,
        );
        expect(mockCloudinaryProvider.uploadBuffer).toHaveBeenCalledWith(
          pdfBytes,
          expect.objectContaining({ resourceType: 'image', mimeType: 'application/pdf' }),
        );
        expect(mockMessageRepository.updateAttachment).toHaveBeenCalledWith(
          mockMessageId,
          expect.objectContaining({
            publicId: 'migrated-inline-pdf',
            mimeType: 'application/pdf',
          }),
        );
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('PATCH / POST /api/v1/messages/conversation/:userId/read', () => {
    test('marks conversation as read with PATCH', async () => {
      mockMessageRepository.markConversationAsRead.mockResolvedValue({
        modifiedCount: 2,
      });

      const response = await request(app)
        .patch(`/api/v1/messages/conversation/${mockPartnerId}/read`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    test('marks conversation as read with POST', async () => {
      mockMessageRepository.markConversationAsRead.mockResolvedValue({
        modifiedCount: 2,
      });

      const response = await request(app)
        .post(`/api/v1/messages/conversation/${mockPartnerId}/read`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('PATCH /api/v1/messages/conversation/:userId/unread', () => {
    test('marks the latest incoming conversation message as unread', async () => {
      mockMessageRepository.markConversationAsUnread.mockResolvedValue({
        matchedCount: 1,
        modifiedCount: 1,
      });

      const response = await request(app)
        .patch(`/api/v1/messages/conversation/${mockPartnerId}/unread`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(mockMessageRepository.markConversationAsUnread).toHaveBeenCalledWith(
        mockUserId,
        mockPartnerId,
      );
    });
  });

  describe('DELETE /api/v1/messages/conversation/:userId', () => {
    test('hides the conversation for the authenticated user', async () => {
      mockMessageRepository.deleteConversationForUser.mockResolvedValue({
        matchedCount: 2,
        modifiedCount: 2,
      });

      const response = await request(app)
        .delete(`/api/v1/messages/conversation/${mockPartnerId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(mockMessageRepository.deleteConversationForUser).toHaveBeenCalledWith(
        mockUserId,
        mockPartnerId,
      );
    });
  });

  describe('GET /api/v1/messages/:messageId', () => {
    test('returns message by ID for authorized participant', async () => {
      mockMessageRepository.findById.mockResolvedValue(mockMessage);

      const response = await request(app)
        .get(`/api/v1/messages/${mockMessageId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.message._id).toBe(mockMessageId);
    });

    test('returns 404 if message not found', async () => {
      mockMessageRepository.findById.mockResolvedValue(null);

      const response = await request(app)
        .get(`/api/v1/messages/${mockMessageId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });

  describe('PATCH / POST /api/v1/messages/:messageId/read', () => {
    test('marks single message as read when caller is recipient', async () => {
      const incomingMessage = {
        ...mockMessage,
        recipientId: mockUserId,
        recipient: mockUserId,
        senderId: mockPartnerId,
        sender: mockPartnerId,
      };
      mockMessageRepository.findById.mockResolvedValue(incomingMessage);
      mockMessageRepository.markAsRead.mockResolvedValue({
        ...incomingMessage,
        readAt: new Date(),
      });

      const response = await request(app)
        .patch(`/api/v1/messages/${mockMessageId}/read`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('DELETE /api/v1/messages/:messageId', () => {
    test('deletes message if caller is sender', async () => {
      mockMessageRepository.findById.mockResolvedValue(mockMessage);
      mockMessageRepository.deleteById.mockResolvedValue(mockMessage);

      const response = await request(app)
        .delete(`/api/v1/messages/${mockMessageId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });
});
