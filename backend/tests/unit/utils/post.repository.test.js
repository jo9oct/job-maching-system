import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const query = {
  sort: jest.fn(),
  skip: jest.fn(),
  limit: jest.fn(),
  populate: jest.fn(),
};

query.sort.mockReturnValue(query);
query.skip.mockReturnValue(query);
query.limit.mockReturnValue(query);
query.populate.mockReturnValue(query);

const mockPostModel = {
  find: jest.fn(),
  countDocuments: jest.fn(),
};

jest.unstable_mockModule('../../../src/models/Post.js', () => ({
  default: mockPostModel,
}));

const { default: postRepository } = await import(
  '../../../src/repositories/post.repository.js'
);

describe('post repository feed ordering', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPostModel.find.mockReturnValue(query);
    mockPostModel.countDocuments.mockResolvedValue(0);
    query.sort.mockReturnValue(query);
    query.skip.mockReturnValue(query);
    query.limit.mockReturnValue(query);
    query.populate.mockReturnValue(query);
  });

  test('orders feed candidates by publication time with stable tie-breakers', async () => {
    await postRepository.findMany({
      page: 1,
      limit: 20,
      sortBy: 'recent',
    });

    expect(query.sort).toHaveBeenCalledWith({
      publishedAt: -1,
      createdAt: -1,
      _id: -1,
    });
  });

  test('excludes blocked posts from public feed queries', async () => {
    await postRepository.findMany({ page: 1, limit: 20 });

    expect(mockPostModel.find).toHaveBeenCalledWith(
      expect.objectContaining({
          $and: expect.arrayContaining([
            { isBlocked: { $ne: true } },
          ]),
      }),
    );
  });

    test('excludes blocked posts from the signed-in general feed, including the owner', async () => {
    const ownerId = '507f1f77bcf86cd799439011';
    await postRepository.findMany({
      page: 1,
      limit: 20,
      userId: ownerId,
    });

    const filter = mockPostModel.find.mock.calls[0][0];
      expect(filter.$and).toContainEqual({ isBlocked: { $ne: true } });
    });

    test('includes blocked posts only in the owner-specific posts query', async () => {
      const ownerId = '507f1f77bcf86cd799439011';
      await postRepository.findMany({
        page: 1,
        limit: 20,
        authorId: ownerId,
        userId: ownerId,
        includeBlocked: true,
      });

      const filter = mockPostModel.find.mock.calls[0][0];
      expect(filter.$and).not.toContainEqual({ isBlocked: { $ne: true } });
      expect(filter.$and).toContainEqual({
        $or: [{ authorId: ownerId }, { author: ownerId }],
      });
  });

  test('counts blocked posts only for the owner-specific posts query', async () => {
      const ownerId = '507f1f77bcf86cd799439011';

      await postRepository.count({ userId: ownerId });
      expect(mockPostModel.countDocuments.mock.calls[0][0].$and).toContainEqual({
        isBlocked: { $ne: true },
      });

      await postRepository.count({
        authorId: ownerId,
        userId: ownerId,
        includeBlocked: true,
      });
      expect(mockPostModel.countDocuments.mock.calls[1][0].$and).not.toContainEqual({
        isBlocked: { $ne: true },
      });
  });
});
