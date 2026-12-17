import { describe, expect, jest, test, beforeEach } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockUserId = '507f1f77bcf86cd799439011';
const mockMediaId = '507f1f77bcf86cd799439022';

const mockUser = {
  _id: mockUserId,
  firstName: 'Media',
  lastName: 'User',
  email: 'mediauser@example.com',
  role: 'job_seeker',
  status: 'active',
  emailVerified: true,
  tokenVersion: 0,
};

const mockMedia = {
  _id: mockMediaId,
  user: mockUserId,
  publicId: 'professional-network/media/mock-img-123',
  url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
  resourceType: 'image',
  format: 'png',
  mimeType: 'image/png',
  originalName: 'test.png',
  bytes: 1024,
  width: 500,
  height: 500,
  duration: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockUserRepository = {
  findById: jest.fn(),
};

const mockMediaRepository = {
  create: jest.fn(),
  findById: jest.fn(),
  findByIdForUser: jest.fn(),
  findByUser: jest.fn(),
  countByUser: jest.fn(),
  updateById: jest.fn(),
  updateByIdForUser: jest.fn(),
  deleteById: jest.fn(),
};

const mockCloudinaryProvider = {
  uploadBuffer: jest.fn(),
  deleteResource: jest.fn(),
};

const mockResumeTextExtractionService = {
  extractResumeText: jest.fn(),
  extractResumeTextFromCloudinary: jest.fn(),
};

const mockPlatformSettingsService = {
  getMaxUploadSizeBytes: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/repositories/user.repository.js',
  () => ({ default: mockUserRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/media.repository.js',
  () => ({ default: mockMediaRepository }),
);

jest.unstable_mockModule(
  '../../../src/providers/cloudinary.provider.js',
  () => ({ default: mockCloudinaryProvider }),
);

jest.unstable_mockModule(
  '../../../src/services/resumeTextExtraction.service.js',
  () => ({ default: mockResumeTextExtractionService }),
);

jest.unstable_mockModule(
  '../../../src/services/platformSettings.service.js',
  () => ({ default: mockPlatformSettingsService }),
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

describe('Media Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserRepository.findById.mockResolvedValue(mockUser);
    mockPlatformSettingsService.getMaxUploadSizeBytes.mockResolvedValue(10 * 1024 * 1024);
    mockResumeTextExtractionService.extractResumeText.mockResolvedValue({
      text: '',
      status: 'unsupported',
    });
  });

  describe('GET /api/v1/media', () => {
    test('returns media items list with pagination', async () => {
      mockMediaRepository.findByUser.mockResolvedValue([mockMedia]);
      mockMediaRepository.countByUser.mockResolvedValue(1);

      const response = await request(app)
        .get('/api/v1/media?page=1&limit=10')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data[0]._id).toBe(mockMediaId);
      expect(response.body.meta.page).toBe(1);
    });

    test('supports type filter in query', async () => {
      mockMediaRepository.findByUser.mockResolvedValue([]);
      mockMediaRepository.countByUser.mockResolvedValue(0);

      const response = await request(app)
        .get('/api/v1/media?type=image')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(mockMediaRepository.findByUser).toHaveBeenCalledWith(
        mockUserId,
        expect.objectContaining({ type: 'image' }),
      );
    });
  });

  describe('POST /api/v1/media & /api/v1/media/upload', () => {
    test('uploads media file successfully on POST /api/v1/media', async () => {
      mockCloudinaryProvider.uploadBuffer.mockResolvedValue({
        public_id: 'sample-public-id',
        secure_url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
        format: 'png',
        bytes: 1024,
        width: 100,
        height: 100,
      });

      mockMediaRepository.create.mockResolvedValue({
        ...mockMedia,
        publicId: 'sample-public-id',
      });

      const response = await request(app)
        .post('/api/v1/media')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', Buffer.from('fake image content'), 'test.png');

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.publicId).toBe('sample-public-id');
    });

    test('uploads media file successfully on POST /api/v1/media/upload', async () => {
      mockCloudinaryProvider.uploadBuffer.mockResolvedValue({
        public_id: 'sample-public-id-2',
        secure_url: 'https://res.cloudinary.com/demo/image/upload/sample2.jpg',
        format: 'png',
        bytes: 2048,
        width: 200,
        height: 200,
      });

      mockMediaRepository.create.mockResolvedValue({
        ...mockMedia,
        publicId: 'sample-public-id-2',
      });

      const response = await request(app)
        .post('/api/v1/media/upload')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', Buffer.from('fake image content'), 'test2.png');

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.publicId).toBe('sample-public-id-2');
    });

    test('accepts PDF files for message attachments', async () => {
      mockResumeTextExtractionService.extractResumeText.mockResolvedValueOnce({
        text: 'Backend developer with Node.js experience.',
        status: 'available',
      });
      mockCloudinaryProvider.uploadBuffer.mockResolvedValue({
        public_id: 'sample-pdf-public-id',
        secure_url: 'https://res.cloudinary.com/demo/image/upload/sample.pdf',
        format: 'pdf',
        bytes: 1024,
      });
      mockMediaRepository.create.mockResolvedValue({
        ...mockMedia,
        publicId: 'sample-pdf-public-id',
        resourceType: 'image',
        mimeType: 'application/pdf',
        originalName: 'resume.pdf',
      });

      const response = await request(app)
        .post('/api/v1/media')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', Buffer.from('fake PDF content'), {
          filename: 'resume.pdf',
          contentType: 'application/pdf',
        });

      expect(response.status).toBe(201);
      expect(response.body.data.mimeType).toBe('application/pdf');
      expect(mockCloudinaryProvider.uploadBuffer).toHaveBeenCalledWith(
        expect.any(Buffer),
        expect.objectContaining({ resourceType: 'image', mimeType: 'application/pdf' }),
      );
      expect(mockMediaRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          extractedText: 'Backend developer with Node.js experience.',
          textExtractionStatus: 'available',
        }),
      );
    });

    test('returns 400 when no file is uploaded', async () => {
      const response = await request(app)
        .post('/api/v1/media')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('file is required');
    });
  });

  describe('GET /api/v1/media/:mediaId', () => {
    test('returns single media by ID', async () => {
      mockMediaRepository.findByIdForUser.mockResolvedValue(mockMedia);

      const response = await request(app)
        .get(`/api/v1/media/${mockMediaId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data._id).toBe(mockMediaId);
    });

    describe('PATCH /api/v1/media/:mediaId', () => {
      test('renames media using an owner-scoped update', async () => {
        mockMediaRepository.updateByIdForUser.mockResolvedValue({
          ...mockMedia,
          originalName: 'portfolio-image.png',
        });

        const response = await request(app)
          .patch(`/api/v1/media/${mockMediaId}`)
          .set('Authorization', `Bearer ${authToken}`)
          .send({ originalName: '  portfolio-image.png  ' });

        expect(response.status).toBe(200);
        expect(response.body.data.originalName).toBe('portfolio-image.png');
        expect(mockMediaRepository.updateByIdForUser).toHaveBeenCalledWith(
          mockMediaId,
          mockUserId,
          { originalName: 'portfolio-image.png' },
        );
      });

      test('rejects empty names without updating the media', async () => {
        const response = await request(app)
          .patch(`/api/v1/media/${mockMediaId}`)
          .set('Authorization', `Bearer ${authToken}`)
          .send({ originalName: '   ' });

        expect(response.status).toBe(400);
        expect(mockMediaRepository.updateByIdForUser).not.toHaveBeenCalled();
      });

      test('returns not found when the media does not belong to the user', async () => {
        mockMediaRepository.updateByIdForUser.mockResolvedValue(null);

        const response = await request(app)
          .patch(`/api/v1/media/${mockMediaId}`)
          .set('Authorization', `Bearer ${authToken}`)
          .send({ originalName: 'portfolio-image.png' });

        expect(response.status).toBe(404);
        expect(mockMediaRepository.updateByIdForUser).toHaveBeenCalledWith(
          mockMediaId,
          mockUserId,
          { originalName: 'portfolio-image.png' },
        );
      });
    });

    describe('PUT /api/v1/media/:mediaId', () => {
      test('replaces an owned media asset and updates its stored metadata', async () => {
        const replacement = {
          ...mockMedia,
          publicId: 'professional-network/media/new-image-123',
          url: 'https://res.cloudinary.com/demo/image/upload/new-image.webp',
          originalName: 'replacement.webp',
          mimeType: 'image/webp',
          format: 'webp',
          bytes: 2048,
        };
        mockMediaRepository.findByIdForUser.mockResolvedValue(mockMedia);
        mockCloudinaryProvider.uploadBuffer.mockResolvedValue({
          public_id: replacement.publicId,
          secure_url: replacement.url,
          format: replacement.format,
          bytes: replacement.bytes,
          width: 800,
          height: 800,
          duration: null,
        });
        mockMediaRepository.updateByIdForUser.mockResolvedValue(replacement);
        mockCloudinaryProvider.deleteResource.mockResolvedValue({ result: 'ok' });

        const response = await request(app)
          .put(`/api/v1/media/${mockMediaId}`)
          .set('Authorization', `Bearer ${authToken}`)
          .field('originalName', 'replacement.webp')
          .attach('file', Buffer.from('edited image'), 'replacement.webp', {
            contentType: 'image/webp',
          });

        expect(response.status).toBe(200);
        expect(response.body.data.publicId).toBe(replacement.publicId);
        expect(response.body.data.originalName).toBe('replacement.webp');
        expect(mockMediaRepository.updateByIdForUser).toHaveBeenCalledWith(
          mockMediaId,
          mockUserId,
          expect.objectContaining({
            publicId: replacement.publicId,
            mimeType: 'image/webp',
            originalName: 'replacement.webp',
          }),
        );
        expect(mockCloudinaryProvider.deleteResource).toHaveBeenCalledWith(
          mockMedia.publicId,
          { resourceType: mockMedia.resourceType },
        );
      });

      test('does not upload a replacement when the media is not owned by the user', async () => {
        mockMediaRepository.findByIdForUser.mockResolvedValue(null);

        const response = await request(app)
          .put(`/api/v1/media/${mockMediaId}`)
          .set('Authorization', `Bearer ${authToken}`)
          .field('originalName', 'replacement.webp')
          .attach('file', Buffer.from('edited image'), 'replacement.webp', {
            contentType: 'image/webp',
          });

        expect(response.status).toBe(404);
        expect(mockCloudinaryProvider.uploadBuffer).not.toHaveBeenCalled();
      });

      test('rejects a replacement request without a file', async () => {
        const response = await request(app)
          .put(`/api/v1/media/${mockMediaId}`)
          .set('Authorization', `Bearer ${authToken}`)
          .field('originalName', 'replacement.webp');

        expect(response.status).toBe(400);
        expect(response.body.message).toContain('file is required');
      });
    });

    test('returns 404 when media does not exist', async () => {
      mockMediaRepository.findByIdForUser.mockResolvedValue(null);

      const response = await request(app)
        .get(`/api/v1/media/${mockMediaId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });

  describe('DELETE /api/v1/media/:mediaId', () => {
    test('deletes media successfully', async () => {
      mockMediaRepository.findByIdForUser.mockResolvedValue(mockMedia);
      mockCloudinaryProvider.deleteResource.mockResolvedValue({ result: 'ok' });
      mockMediaRepository.deleteById.mockResolvedValue(mockMedia);

      const response = await request(app)
        .delete(`/api/v1/media/${mockMediaId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeNull();
    });
  });
});
