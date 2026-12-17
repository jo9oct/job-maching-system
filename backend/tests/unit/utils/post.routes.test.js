import { describe, expect, jest, test, beforeEach } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockUserId = '507f1f77bcf86cd799439011';
const mockPostId = '507f1f77bcf86cd799439022';
const mockCommentId = '507f1f77bcf86cd799439033';

const mockUser = {
  _id: mockUserId,
  firstName: 'Post',
  lastName: 'Author',
  email: 'postauthor@example.com',
  role: 'job_seeker',
  emailVerified: true,
  status: 'active',
  tokenVersion: 0,
};

const mockPost = {
  _id: mockPostId,
  authorId: mockUserId,
  author: mockUserId,
  content: 'Hello community, this is my first post!',
  media: [],
  visibility: 'public',
  likes: [],
  likesCount: 0,
  comments: [
    {
      _id: mockCommentId,
      userId: mockUserId,
      user: mockUserId,
      content: 'Great post!',
      createdAt: new Date(),
    },
  ],
  commentsCount: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockUserRepository = {
  findById: jest.fn(),
  createReviewRequest: jest.fn(),
};

const mockPostRepository = {
  create: jest.fn(),
  findById: jest.fn(),
  findMany: jest.fn(),
  findMediaByAuthor: jest.fn(),
  createReviewRequest: jest.fn(),
  count: jest.fn(),
  updateById: jest.fn(),
  deleteById: jest.fn(),
  addLike: jest.fn(),
  removeLike: jest.fn(),
  addComment: jest.fn(),
  deleteComment: jest.fn(),
  findInteractedByUser: jest.fn(),
};

const mockJobSeekerProfileRepository = {
  findByUserId: jest.fn(),
};

const mockConnectionRepository = {
  findAcceptedUserIds: jest.fn(),
};

const mockContentModerationService = {
  moderatePostText: jest.fn(),
};

const mockPostAssistantService = {
  generateSuggestion: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/repositories/user.repository.js',
  () => ({ default: mockUserRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/post.repository.js',
  () => ({ default: mockPostRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/jobSeekerProfile.repository.js',
  () => ({ default: mockJobSeekerProfileRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/connection.repository.js',
  () => ({ default: mockConnectionRepository }),
);

jest.unstable_mockModule(
  '../../../src/ai/contentModeration.service.js',
  () => ({ default: mockContentModerationService }),
);

jest.unstable_mockModule(
  '../../../src/ai/postAssistant.service.js',
  () => ({ default: mockPostAssistantService }),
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

describe('Post Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserRepository.findById.mockResolvedValue(mockUser);
    mockJobSeekerProfileRepository.findByUserId.mockResolvedValue(null);
    mockConnectionRepository.findAcceptedUserIds.mockResolvedValue([]);
    mockPostRepository.findInteractedByUser.mockResolvedValue([]);
    mockContentModerationService.moderatePostText.mockResolvedValue(null);
    mockPostAssistantService.generateSuggestion.mockResolvedValue(
      'A professional draft based on your notes.',
    );
  });

  describe('GET /api/v1/posts', () => {
    test('returns posts feed with pagination', async () => {
      mockPostRepository.findMany.mockResolvedValue([mockPost]);
      mockPostRepository.count.mockResolvedValue(1);

      const response = await request(app)
        .get('/api/v1/posts?page=1&limit=10')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.posts).toHaveLength(1);
      expect(response.body.meta.pagination.total).toBe(1);
    });

    describe('GET /api/v1/posts/mine/media', () => {
      test("returns paginated media from the authenticated user's post records", async () => {
        mockPostRepository.findMediaByAuthor.mockResolvedValue({
          media: [{
            postId: mockPostId,
            mediaIndex: 0,
            content: 'My portfolio',
            publishedAt: new Date().toISOString(),
            media: { url: 'https://cdn.example.com/portfolio.png', type: 'image' },
          }],
          total: 1,
          page: 2,
          limit: 5,
        });

        const response = await request(app)
          .get('/api/v1/posts/mine/media?page=2&limit=5')
          .set('Authorization', `Bearer ${authToken}`);

        expect(response.status).toBe(200);
        expect(response.body.data.media).toHaveLength(1);
        expect(response.body.meta.pagination).toEqual({
          page: 2,
          limit: 5,
          total: 1,
          totalPages: 1,
        });
        expect(mockPostRepository.findMediaByAuthor).toHaveBeenCalledWith(
          mockUserId,
          { page: 2, limit: 5 },
        );
      });

      test('requires authentication', async () => {
        const response = await request(app).get('/api/v1/posts/mine/media');

        expect(response.status).toBe(401);
      });
    });

    describe('GET /api/v1/posts/mine', () => {
      test('returns only posts owned by the authenticated account', async () => {
        mockPostRepository.findMany.mockResolvedValue([mockPost]);
        mockPostRepository.count.mockResolvedValue(1);

        const response = await request(app)
          .get('/api/v1/posts/mine?page=2&limit=5')
          .set('Authorization', `Bearer ${authToken}`);

        expect(response.status).toBe(200);
        expect(response.body.data.posts).toHaveLength(1);
        expect(mockPostRepository.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            authorId: mockUserId,
            userId: mockUserId,
            page: 2,
            limit: 5,
            sortBy: 'recent',
          }),
        );
        expect(mockPostRepository.count).toHaveBeenCalledWith(
          expect.objectContaining({
            authorId: mockUserId,
            userId: mockUserId,
          }),
        );
      });

      test('requires authentication', async () => {
        const response = await request(app).get('/api/v1/posts/mine');

        expect(response.status).toBe(401);
      });
    });

    test('passes the viewer and requested sort to the feed query', async () => {
      mockPostRepository.findMany.mockResolvedValue([mockPost]);
      mockPostRepository.count.mockResolvedValue(1);

      const response = await request(app)
        .get('/api/v1/posts?sortBy=recent')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(mockPostRepository.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          sortBy: 'recent',
          userId: mockUserId,
          connectionIds: [],
        }),
      );
      expect(mockPostRepository.count).toHaveBeenCalledWith(
        expect.objectContaining({ userId: mockUserId }),
      );
    });

    test('ranks connected and skill-relevant posts ahead of unrelated posts', async () => {
      const connectedAuthorId = '507f1f77bcf86cd799439088';
      mockConnectionRepository.findAcceptedUserIds.mockResolvedValue([connectedAuthorId]);
      mockJobSeekerProfileRepository.findByUserId.mockResolvedValue({
        skills: ['React'],
        interests: [],
      });
      mockPostRepository.findMany.mockResolvedValue([
        {
          ...mockPost,
          _id: '507f1f77bcf86cd799439077',
          authorId: '507f1f77bcf86cd799439077',
          author: '507f1f77bcf86cd799439077',
          content: 'A general community update.',
          publishedAt: new Date(),
        },
        {
          ...mockPost,
          _id: '507f1f77bcf86cd799439088',
          authorId: connectedAuthorId,
          author: connectedAuthorId,
          content: 'Sharing a React project update.',
          publishedAt: new Date(),
        },
      ]);
      mockPostRepository.count.mockResolvedValue(2);

      const response = await request(app)
        .get('/api/v1/posts?limit=1')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.posts[0].authorId).toBe(connectedAuthorId);
      expect(mockPostRepository.findInteractedByUser).toHaveBeenCalledWith(
        mockUserId,
        { limit: 50 },
      );
    });

    test('prioritizes a fresh relevant post over an older popular post', async () => {
      const oldPost = {
        ...mockPost,
        _id: '507f1f77bcf86cd799439077',
        authorId: '507f1f77bcf86cd799439077',
        author: '507f1f77bcf86cd799439077',
        content: 'React platform update',
        publishedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        likesCount: 10000,
        commentsCount: 0,
        sharesCount: 0,
      };
      const freshPost = {
        ...oldPost,
        _id: '507f1f77bcf86cd799439088',
        authorId: '507f1f77bcf86cd799439088',
        author: '507f1f77bcf86cd799439088',
        publishedAt: new Date(),
        likesCount: 0,
      };
      mockJobSeekerProfileRepository.findByUserId.mockResolvedValue({
        skills: ['React'],
        interests: [],
      });
      mockPostRepository.findMany.mockResolvedValue([oldPost, freshPost]);
      mockPostRepository.count.mockResolvedValue(2);

      const response = await request(app)
        .get('/api/v1/posts?sortBy=relevant')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.posts[0]._id).toBe(freshPost._id);
    });

    test('removes repetitive content from the most recent page', async () => {
      const duplicate = {
        ...mockPost,
        _id: '507f1f77bcf86cd799439077',
      };
      const distinct = {
        ...mockPost,
        _id: '507f1f77bcf86cd799439088',
        content: 'A different update from the author.',
      };
      mockPostRepository.findMany.mockResolvedValue([mockPost, duplicate, distinct]);
      mockPostRepository.count.mockResolvedValue(3);

      const response = await request(app)
        .get('/api/v1/posts?sortBy=recent')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.posts.map((post) => post._id)).toEqual([
        mockPost._id,
        distinct._id,
      ]);
    });
  });

  describe('POST /api/v1/posts', () => {
    test('creates a post with content and returns 201', async () => {
      mockPostRepository.create.mockResolvedValue(mockPost);

      const response = await request(app)
        .post('/api/v1/posts')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          content: 'Hello community, this is my first post!',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.post._id).toBe(mockPostId);
    });

    test('stores posts flagged by automatic moderation as blocked and does not publish them', async () => {
      mockContentModerationService.moderatePostText.mockResolvedValue({
        flagged: true,
        reason: 'Potential targeted harassment.',
      });
      mockPostRepository.create.mockImplementation(async (data) => ({
        ...mockPost,
        ...data,
      }));

      const response = await request(app)
        .post('/api/v1/posts')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ content: 'Flagged content for review.' });

      expect(response.status).toBe(201);
      expect(response.body.message).toMatch(/held for moderation/i);
      expect(response.body.data.post.isBlocked).toBe(true);
      expect(mockPostRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          isBlocked: true,
          blockReason: 'Potential targeted harassment.',
        }),
      );
      expect(mockConnectionRepository.findAcceptedUserIds).not.toHaveBeenCalled();
    });

    test('rejects post creation when both content and media are empty with 400', async () => {
      const response = await request(app)
        .post('/api/v1/posts')
        .set('Authorization', `Bearer ${authToken}`)
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  test('generates post writing assistance through the authenticated AI endpoint', async () => {
    mockUserRepository.findById.mockResolvedValue(mockUser);
    mockPostAssistantService.generateSuggestion.mockResolvedValue(
      'A professional draft based on your notes.',
    );

    const response = await request(app)
      .post('/api/v1/posts/ai-assist')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ content: 'Notes about finishing a React portfolio.' });

    expect(response.status).toBe(200);
    expect(response.body.data.suggestion).toBe(
      'A professional draft based on your notes.',
    );
    expect(mockPostAssistantService.generateSuggestion).toHaveBeenCalledWith({
      content: 'Notes about finishing a React portfolio.',
      userId: mockUserId,
    });
  });

  describe('POST /api/v1/posts/:postId/review-request', () => {
    test('allows the post owner to submit a review message for a blocked post', async () => {
      mockPostRepository.findById.mockResolvedValue({
        ...mockPost,
        isBlocked: true,
      });
      mockPostRepository.createReviewRequest.mockResolvedValue({
        ...mockPost,
        isBlocked: true,
        reviewRequest: { reason: 'I corrected the issue.', status: 'pending' },
      });

      const response = await request(app)
        .post(`/api/v1/posts/${mockPostId}/review-request`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ reason: 'I corrected the issue.' });

      expect(response.status).toBe(201);
      expect(response.body.data.post.reviewRequest.status).toBe('pending');
      expect(mockPostRepository.createReviewRequest).toHaveBeenCalledWith(
        mockPostId,
        mockUserId,
        'I corrected the issue.',
      );
    });

    test('rejects duplicate pending review requests', async () => {
      mockPostRepository.findById.mockResolvedValue({
        ...mockPost,
        isBlocked: true,
        reviewRequest: { status: 'pending' },
      });

      const response = await request(app)
        .post(`/api/v1/posts/${mockPostId}/review-request`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ reason: 'Please review this corrected post.' });

      expect(response.status).toBe(409);
      expect(mockPostRepository.createReviewRequest).not.toHaveBeenCalled();
    });

    test('requires a meaningful review message', async () => {
      const response = await request(app)
        .post(`/api/v1/posts/${mockPostId}/review-request`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ reason: 'ok' });

      expect(response.status).toBe(400);
      expect(mockPostRepository.createReviewRequest).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/v1/posts/:postId', () => {
    test('returns post by ID', async () => {
      mockPostRepository.findById.mockResolvedValue(mockPost);

      const response = await request(app)
        .get(`/api/v1/posts/${mockPostId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.post._id).toBe(mockPostId);
    });

    test('returns 404 when post is not found', async () => {
      mockPostRepository.findById.mockResolvedValue(null);

      const response = await request(app)
        .get(`/api/v1/posts/${mockPostId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });

    test("does not expose another user's private post", async () => {
      mockPostRepository.findById.mockResolvedValue({
        ...mockPost,
        authorId: '507f1f77bcf86cd799439099',
        author: '507f1f77bcf86cd799439099',
        visibility: 'private',
      });

      const response = await request(app)
        .get(`/api/v1/posts/${mockPostId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
    });

    test('does not expose blocked posts to other users', async () => {
      mockPostRepository.findById.mockResolvedValue({
        ...mockPost,
        authorId: '507f1f77bcf86cd799439099',
        author: '507f1f77bcf86cd799439099',
        isBlocked: true,
      });

      const response = await request(app)
        .get(`/api/v1/posts/${mockPostId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });

  describe('PATCH /api/v1/posts/:postId', () => {
    test('updates post when caller is author', async () => {
      mockPostRepository.findById.mockResolvedValue(mockPost);
      mockPostRepository.updateById.mockResolvedValue({
        ...mockPost,
        content: 'Updated content!',
      });

      const response = await request(app)
        .patch(`/api/v1/posts/${mockPostId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ content: 'Updated content!' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.post.content).toBe('Updated content!');
    });
  });

  describe('DELETE /api/v1/posts/:postId', () => {
    test('deletes post when caller is author', async () => {
      mockPostRepository.findById.mockResolvedValue(mockPost);
      mockPostRepository.deleteById.mockResolvedValue(mockPost);

      const response = await request(app)
        .delete(`/api/v1/posts/${mockPostId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('POST / DELETE /api/v1/posts/:postId/like', () => {
    test('likes a post with POST', async () => {
      mockPostRepository.findById.mockResolvedValue(mockPost);
      mockPostRepository.addLike.mockResolvedValue({
        ...mockPost,
        likesCount: 1,
        likes: [mockUserId],
      });

      const response = await request(app)
        .post(`/api/v1/posts/${mockPostId}/like`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.post.likesCount).toBe(1);
    });

    test('unlikes a post with DELETE', async () => {
      mockPostRepository.findById.mockResolvedValue(mockPost);
      mockPostRepository.removeLike.mockResolvedValue({
        ...mockPost,
        likesCount: 0,
        likes: [],
      });

      const response = await request(app)
        .delete(`/api/v1/posts/${mockPostId}/like`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('Comments API (/api/v1/posts/:postId/comments)', () => {
    test('adds comment with POST and returns 201', async () => {
      mockPostRepository.findById.mockResolvedValue(mockPost);
      mockPostRepository.addComment.mockResolvedValue({
        ...mockPost,
        commentsCount: 2,
      });

      const response = await request(app)
        .post(`/api/v1/posts/${mockPostId}/comments`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ content: 'Awesome thought!' });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
    });

    test('retrieves comments with GET', async () => {
      mockPostRepository.findById.mockResolvedValue(mockPost);

      const response = await request(app)
        .get(`/api/v1/posts/${mockPostId}/comments`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.comments).toHaveLength(1);
    });

    test('deletes comment with DELETE', async () => {
      mockPostRepository.findById.mockResolvedValue(mockPost);
      mockPostRepository.deleteComment.mockResolvedValue({
        ...mockPost,
        commentsCount: 0,
      });

      const response = await request(app)
        .delete(`/api/v1/posts/${mockPostId}/comments/${mockCommentId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });
});
