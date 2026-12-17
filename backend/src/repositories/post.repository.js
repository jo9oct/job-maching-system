import Post from '../models/Post.js';
import Report from '../models/Report.js';

const POPULATE_AUTHOR =
  'firstName lastName userName email profilePicture profileImage avatar role headline company';

const POPULATE_COMMENT_USER =
  'firstName lastName userName email profilePicture profileImage avatar';

const create = async (postData) => {
  const authorId = postData.authorId || postData.author;
  const newPost = await Post.create({
    ...postData,
    authorId,
    author: authorId,
  });
  return findById(newPost._id);
};

const findById = async (postId) =>
  Post.findOne({ _id: postId, deletedAt: null })
    .populate('authorId', POPULATE_AUTHOR)
    .populate('author', POPULATE_AUTHOR)
    .populate('comments.userId', POPULATE_COMMENT_USER)
    .populate('comments.user', POPULATE_COMMENT_USER);

const findByIdForAdmin = async (postId) =>
  Post.findById(postId)
    .populate('authorId', POPULATE_AUTHOR)
    .populate('author', POPULATE_AUTHOR);

const findCommentById = async (commentId) => {
  const post = await Post.findOne({ 'comments._id': commentId })
    .select('_id comments')
    .lean();
  return post?.comments?.find((comment) => comment._id.toString() === commentId.toString()) || null;
};

const removeReportedComment = async (commentId) =>
  Post.findOneAndUpdate(
    { 'comments._id': commentId },
    {
      $pull: { comments: { _id: commentId } },
      $inc: { commentsCount: -1 },
    },
    { new: true },
  );

const findMany = async ({
  page = 1,
  limit = 20,
  authorId,
  search,
  userId,
  connectionIds = [],
  includeBlocked = false,
  skip: customSkip,
} = {}) => {
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Math.min(Number(limit) || 20, 500));
  const skip = customSkip !== undefined ? customSkip : (pageNum - 1) * limitNum;

  const filter = {
    deletedAt: null,
  };

  const conditions = [];
  if (authorId) {
    conditions.push({ $or: [{ authorId }, { author: authorId }] });
  }

  if (userId) {
    const allowedAuthors = [userId, ...connectionIds];
    conditions.push({
      $or: [
        { visibility: 'public' },
        { visibility: { $exists: false } },
        {
          visibility: 'connections',
          $or: [
            { authorId: { $in: allowedAuthors } },
            { author: { $in: allowedAuthors } },
          ],
        },
        { authorId: userId },
        { author: userId },
      ],
    });
  } else {
    conditions.push({ visibility: 'public' });
  }

  const isOwnerPostsQuery = includeBlocked
    && userId
    && authorId
    && userId.toString() === authorId.toString();
  if (!isOwnerPostsQuery) {
    conditions.push({ isBlocked: { $ne: true } });
  }

  if (search) {
    conditions.push({ $text: { $search: search } });
  }

  if (conditions.length > 0) {
    filter.$and = conditions;
  }

  return Post.find(filter)
    .sort({ publishedAt: -1, createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limitNum)
    .populate('authorId', POPULATE_AUTHOR)
    .populate('author', POPULATE_AUTHOR)
    .populate('comments.userId', POPULATE_COMMENT_USER)
    .populate('comments.user', POPULATE_COMMENT_USER);
};

const findMediaByAuthor = async (authorId, { page = 1, limit = 24 } = {}) => {
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Math.min(Number(limit) || 24, 100));
  const [result = { items: [], total: [] }] = await Post.aggregate([
    {
      $match: {
        deletedAt: null,
        $or: [{ authorId }, { author: authorId }],
        'media.0': { $exists: true },
      },
    },
    {
      $unwind: {
        path: '$media',
        includeArrayIndex: 'mediaIndex',
      },
    },
    { $sort: { publishedAt: -1, createdAt: -1, _id: -1 } },
    {
      $facet: {
        items: [
          { $skip: (pageNum - 1) * limitNum },
          { $limit: limitNum },
          {
            $project: {
              _id: 0,
              postId: '$_id',
              mediaIndex: 1,
              content: 1,
              publishedAt: { $ifNull: ['$publishedAt', '$createdAt'] },
              media: 1,
              isBlocked: 1,
              blockReason: 1,
              reviewRequest: 1,
            },
          },
        ],
        total: [{ $count: 'count' }],
      },
    },
  ]);

  return {
    media: result.items,
    total: result.total[0]?.count || 0,
    page: pageNum,
    limit: limitNum,
  };
};

const findAllForAdmin = async ({
  skip = 0,
  limit = 20,
  status,
  search,
} = {}) => {
  const match = {};
  if (status === 'active') {
    match.deletedAt = null;
    match.isBlocked = { $ne: true };
  }
  if (status === 'blocked') {
    match.deletedAt = null;
    match.isBlocked = true;
  }
  if (status === 'review') {
    match.deletedAt = null;
    match['reviewRequest.status'] = 'pending';
  }
  if (status === 'removed') match.deletedAt = { $ne: null };
  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    match.$or = [
      { content: { $regex: escapedSearch, $options: 'i' } },
      { 'media.url': { $regex: escapedSearch, $options: 'i' } },
    ];
  }

  const [result = { items: [], total: [] }] = await Post.aggregate([
    { $match: match },
    {
      $facet: {
        items: [
          { $sort: { createdAt: -1, _id: -1 } },
          { $skip: skip },
          { $limit: limit },
          { $addFields: { _ownerId: { $ifNull: ['$authorId', '$author'] } } },
          {
            $lookup: {
              from: 'users',
              localField: '_ownerId',
              foreignField: '_id',
              pipeline: [
                { $project: { firstName: 1, lastName: 1, email: 1, role: 1 } },
              ],
              as: 'owner',
            },
          },
          {
            $lookup: {
              from: Report.collection.name,
              let: { postId: '$_id' },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ['$targetId', '$$postId'] },
                        {
                          $or: [
                            { $eq: ['$targetType', 'post'] },
                            { $eq: ['$type', 'post'] },
                          ],
                        },
                      ],
                    },
                  },
                },
                { $count: 'count' },
              ],
              as: 'reportSummary',
            },
          },
          {
            $addFields: {
              owner: { $arrayElemAt: ['$owner', 0] },
              reportCount: {
                $ifNull: [{ $arrayElemAt: ['$reportSummary.count', 0] }, 0],
              },
            },
          },
          {
            $project: {
              _ownerId: 0,
              reportSummary: 0,
              likes: 0,
              comments: 0,
            },
          },
        ],
        total: [{ $count: 'total' }],
      },
    },
  ]);

  return {
    items: result.items,
    total: result.total[0]?.total || 0,
  };
};

const count = async ({
  authorId,
  search,
  userId,
  connectionIds = [],
  includeBlocked = false,
} = {}) => {
  const filter = {
    deletedAt: null,
  };

  const conditions = [];
  if (authorId) {
    conditions.push({ $or: [{ authorId }, { author: authorId }] });
  }

  if (userId) {
    const allowedAuthors = [userId, ...connectionIds];
    conditions.push({
      $or: [
        { visibility: 'public' },
        { visibility: { $exists: false } },
        {
          visibility: 'connections',
          $or: [
            { authorId: { $in: allowedAuthors } },
            { author: { $in: allowedAuthors } },
          ],
        },
        { authorId: userId },
        { author: userId },
      ],
    });
  } else {
    conditions.push({ visibility: 'public' });
  }

  const isOwnerPostsQuery = includeBlocked
    && userId
    && authorId
    && userId.toString() === authorId.toString();
  if (!isOwnerPostsQuery) {
    conditions.push({ isBlocked: { $ne: true } });
  }

  if (search) {
    conditions.push({ $text: { $search: search } });
  }

  if (conditions.length > 0) {
    filter.$and = conditions;
  }

  return Post.countDocuments(filter);
};

const findInteractedByUser = async (userId, { limit = 50 } = {}) =>
  Post.find({
    deletedAt: null,
    isBlocked: { $ne: true },
    $or: [
      { likes: userId },
      { 'comments.userId': userId },
      { 'comments.user': userId },
    ],
  })
    .select('content createdAt')
    .sort({ createdAt: -1 })
    .limit(Math.min(Number(limit) || 50, 100))
    .lean();

const updateById = async (postId, updateData) =>
  Post.findOneAndUpdate(
    { _id: postId, deletedAt: null, isBlocked: { $ne: true } },
    updateData,
    {
      new: true,
      runValidators: true,
    },
  )
    .populate('authorId', POPULATE_AUTHOR)
    .populate('author', POPULATE_AUTHOR);

const deleteById = async (postId) =>
  Post.findByIdAndUpdate(
    postId,
    {
      deletedAt: new Date(),
    },
    {
      new: true,
    },
  );

const setModerationStatus = async (postId, removed, reason, adminId) =>
  Post.findOneAndUpdate(
    removed
      ? {
          _id: postId,
          deletedAt: null,
          moderationStatus: { $ne: 'removed' },
        }
      : {
          _id: postId,
          moderationStatus: 'removed',
        },
    {
      $set: {
        deletedAt: removed ? new Date() : null,
        moderationReason: reason || '',
        moderationStatus: removed ? 'removed' : 'restored',
        moderatedAt: new Date(),
        moderatedBy: adminId,
      },
    },
    { new: true, runValidators: true },
  )
    .populate('authorId', POPULATE_AUTHOR)
    .populate('author', POPULATE_AUTHOR);

const setBlocked = async (postId, blocked, reason, adminId) => {
  const filter = blocked
    ? { _id: postId, deletedAt: null, isBlocked: { $ne: true } }
    : { _id: postId, deletedAt: null, isBlocked: true };
  const update = blocked
    ? {
        $set: {
          isBlocked: true,
          blockReason: reason,
          blockedAt: new Date(),
          blockedBy: adminId,
        },
        $unset: { reviewRequest: 1 },
      }
    : {
        $set: { isBlocked: false },
      };

  return Post.findOneAndUpdate(
    filter,
    update,
    { new: true, runValidators: true },
  )
    .populate('authorId', POPULATE_AUTHOR)
    .populate('author', POPULATE_AUTHOR);
};

const createReviewRequest = async (postId, authorId, reason) =>
  Post.findOneAndUpdate(
    {
      _id: postId,
      deletedAt: null,
      isBlocked: true,
      'reviewRequest.status': { $ne: 'pending' },
      $or: [{ authorId }, { author: authorId }],
    },
    {
      $set: {
        'reviewRequest.reason': reason,
        'reviewRequest.status': 'pending',
        'reviewRequest.requestedAt': new Date(),
      },
      $unset: {
        'reviewRequest.decidedAt': 1,
        'reviewRequest.decisionReason': 1,
        'reviewRequest.decidedBy': 1,
      },
    },
    { new: true, runValidators: true },
  )
    .populate('authorId', POPULATE_AUTHOR)
    .populate('author', POPULATE_AUTHOR);

const decideReviewRequest = async (postId, decision, decisionReason, adminId) =>
  Post.findOneAndUpdate(
    {
      _id: postId,
      deletedAt: null,
      isBlocked: true,
      'reviewRequest.status': 'pending',
    },
    {
      $set: {
        isBlocked: decision !== 'approve',
        'reviewRequest.status': decision === 'approve' ? 'approved' : 'rejected',
        'reviewRequest.decidedAt': new Date(),
        'reviewRequest.decisionReason': decisionReason || '',
        'reviewRequest.decidedBy': adminId,
      },
    },
    { new: true, runValidators: true },
  )
    .populate('authorId', POPULATE_AUTHOR)
    .populate('author', POPULATE_AUTHOR);

const addLike = async (postId, userId) =>
  Post.findOneAndUpdate(
    {
      _id: postId,
      likes: { $ne: userId },
      deletedAt: null,
      isBlocked: { $ne: true },
    },
    {
      $addToSet: { likes: userId },
      $inc: { likesCount: 1 },
    },
    {
      new: true,
      runValidators: true,
    },
  )
    .populate('authorId', POPULATE_AUTHOR)
    .populate('author', POPULATE_AUTHOR);

const removeLike = async (postId, userId) =>
  Post.findOneAndUpdate(
    {
      _id: postId,
      likes: userId,
      deletedAt: null,
      isBlocked: { $ne: true },
    },
    {
      $pull: { likes: userId },
      $inc: { likesCount: -1 },
    },
    {
      new: true,
      runValidators: true,
    },
  )
    .populate('authorId', POPULATE_AUTHOR)
    .populate('author', POPULATE_AUTHOR);

const addComment = async (postId, { userId, content }) =>
  Post.findOneAndUpdate(
    { _id: postId, deletedAt: null, isBlocked: { $ne: true } },
    {
      $push: {
        comments: {
          userId,
          user: userId,
          content,
          createdAt: new Date(),
        },
      },
      $inc: { commentsCount: 1 },
    },
    {
      new: true,
      runValidators: true,
    },
  )
    .populate('authorId', POPULATE_AUTHOR)
    .populate('author', POPULATE_AUTHOR)
    .populate('comments.userId', POPULATE_COMMENT_USER)
    .populate('comments.user', POPULATE_COMMENT_USER);

const deleteComment = async (postId, commentId) =>
  Post.findOneAndUpdate(
    { _id: postId, deletedAt: null, isBlocked: { $ne: true } },
    {
      $pull: {
        comments: { _id: commentId },
      },
      $inc: { commentsCount: -1 },
    },
    {
      new: true,
      runValidators: true,
    },
  )
    .populate('authorId', POPULATE_AUTHOR)
    .populate('author', POPULATE_AUTHOR)
    .populate('comments.userId', POPULATE_COMMENT_USER)
    .populate('comments.user', POPULATE_COMMENT_USER);

const addShare = async (postId) =>
  Post.findOneAndUpdate(
    { _id: postId, deletedAt: null, isBlocked: { $ne: true } },
    { $inc: { sharesCount: 1 } },
    {
      new: true,
      runValidators: true,
    },
  )
    .populate('authorId', POPULATE_AUTHOR)
    .populate('author', POPULATE_AUTHOR)
    .populate('comments.userId', POPULATE_COMMENT_USER)
    .populate('comments.user', POPULATE_COMMENT_USER);

export default {
  create,
  findById,
  findByIdForAdmin,
  findCommentById,
  removeReportedComment,
  findMany,
  findMediaByAuthor,
  findAllForAdmin,
  count,
  findInteractedByUser,
  updateById,
  deleteById,
  setModerationStatus,
  setBlocked,
  createReviewRequest,
  decideReviewRequest,
  addLike,
  removeLike,
  addComment,
  deleteComment,
  addShare,
};
