import postRepository from '../repositories/post.repository.js';
import jobSeekerProfileRepository from '../repositories/jobSeekerProfile.repository.js';
import connectionRepository from '../repositories/connection.repository.js';
import userRepository from '../repositories/user.repository.js';
import { emitPostPublished } from '../events/post.events.js';
import contentModerationService from '../ai/contentModeration.service.js';
import postAssistantService from '../ai/postAssistant.service.js';

const FEED_STOP_WORDS = new Set([
  'about', 'and', 'are', 'for', 'from', 'have', 'into', 'that', 'the', 'their',
  'this', 'with', 'your', 'you',
]);

const createError = (
  message,
  statusCode = 400,
) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const getEntityId = (entity) => {
  if (!entity) return null;
  if (typeof entity === 'string') return entity;
  if (entity._id) return entity._id.toString();
  return entity.toString();
};

const normalizeText = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const getAuthorId = (post) =>
  getEntityId(post.authorId) || getEntityId(post.author);

const getPostActivityTerms = (posts) =>
  Array.from(new Set(
    posts
      .flatMap((post) => normalizeText(post.content).split(' '))
      .filter((term) => term.length >= 4),
  ));

const termAppears = (content, term) => {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9+#])${escaped}($|[^a-z0-9+#])`).test(content);
};

const scorePost = (post, { skillTerms, fieldTerms, activityTerms, connectedIds }) => {
  const content = normalizeText(post.content);
  const authorId = getAuthorId(post);
  const skillMatches = skillTerms.filter((term) => termAppears(content, term));
  const fieldMatches = fieldTerms.filter((term) => termAppears(content, term));
  const activityMatches = activityTerms.filter((term) => termAppears(content, term));
  const engagement = Math.min(
    10,
    Math.log1p(
      (Number(post.likesCount) || 0) +
      (Number(post.commentsCount) || 0) * 3 +
      (Number(post.sharesCount) || 0) * 4,
    ) * 2.5,
  );
  const ageHours = Math.max(
    0,
    (Date.now() - new Date(post.publishedAt || post.createdAt || 0).getTime()) / 3600000,
  );
  const recency = Number.isFinite(ageHours) ? 30 * Math.exp(-ageHours / 48) : 0;

  return (
    (connectedIds.has(authorId) ? 25 : 0) +
    Math.min(36, skillMatches.length * 12) +
    Math.min(15, fieldMatches.length * 5) +
    Math.min(16, activityMatches.length * 4) +
    engagement +
    recency
  );
};

const deduplicatePosts = (posts) => {
  const seenIds = new Set();
  const seenContent = new Set();

  return posts.filter((post) => {
    const id = getEntityId(post._id || post.id);
    if (id && seenIds.has(id)) return false;
    if (id) seenIds.add(id);

    const content = normalizeText(post.content);
    const authorId = getAuthorId(post);
    if (content && authorId) {
      const contentKey = `${authorId}:${content}`;
      if (seenContent.has(contentKey)) return false;
      seenContent.add(contentKey);
    }

    return true;
  });
};

const getPostForViewer = async ({ postId, userId }) => {
  const post = await postRepository.findById(postId);

  if (!post) {
    throw createError('Post not found.', 404);
  }

  const viewerId = userId?.toString();
  const authorId = getAuthorId(post);
  if (post.isBlocked && (!viewerId || authorId !== viewerId)) {
    throw createError('Post not found.', 404);
  }
  if ((post.visibility || 'public') === 'public' || (viewerId && authorId === viewerId)) {
    return post;
  }

  if (post.visibility === 'connections' && viewerId) {
    const connectionIds = await connectionRepository.findAcceptedUserIds(userId);
    if (connectionIds.includes(authorId)) return post;
  }

  throw createError('Post not found.', 404);
};

const createPost = async ({
  authorId,
  content = '',
  media = [],
  visibility = 'public',
}) => {
  const moderation = await contentModerationService.moderatePostText(content);
  const post = await postRepository.create({
    authorId,
    author: authorId,
    content: typeof content === 'string' ? content.trim() : '',
    media,
    visibility: visibility || 'public',
    likes: [],
    likesCount: 0,
    comments: [],
    commentsCount: 0,
    isBlocked: Boolean(moderation?.flagged),
    blockReason: moderation?.reason || '',
    moderationReason: moderation?.reason || '',
    blockedAt: moderation?.flagged ? new Date() : null,
    moderatedAt: moderation ? new Date() : null,
  });

  if (!post.isBlocked && post.visibility !== 'private') {
    emitPostPublished(post);
  }

  return post;
};

const generatePostSuggestion = async ({ content = '', userId } = {}) => (
  postAssistantService.generateSuggestion({ content, userId })
);

const getPosts = async ({
  page = 1,
  limit = 20,
  authorId,
  search,
  sortBy = 'relevant',
  userId,
  includeBlocked = false,
}) => {
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Math.min(Number(limit) || 20, 100));
  const connectedIds = userId
    ? await connectionRepository.findAcceptedUserIds(userId)
    : [];
  const connectionSet = new Set(connectedIds.map((id) => id.toString()));
  const canRank = Boolean(userId) && sortBy === 'relevant';

  const candidateLimit = canRank ? 500 : limitNum;
  const [posts, total, profile, interactedPosts, currentUser] = await Promise.all([
    postRepository.findMany({
      page: canRank ? 1 : pageNum,
      limit: candidateLimit,
      authorId,
      search,
      userId,
      includeBlocked,
      connectionIds: connectedIds,
      sortBy,
    }),
    postRepository.count({
      authorId,
      search,
      userId,
      includeBlocked,
      connectionIds: connectedIds,
    }),
    canRank ? jobSeekerProfileRepository.findByUserId(userId) : null,
    canRank ? postRepository.findInteractedByUser(userId, { limit: 50 }) : [],
    userId ? userRepository.findById(userId) : null,
  ]);

  let visiblePosts = posts;
  let totalPosts = total;

  if (canRank) {
    const profileData = profile?.toObject ? profile.toObject() : profile || {};
    const userData = currentUser?.toObject ? currentUser.toObject() : currentUser || {};
    const professionalInfo = profileData.professionalInfo || {};
    const skillTerms = Array.from(new Set([
      ...(profileData.skills || []),
    ].flatMap((value) => {
      const normalized = normalizeText(value);
      return normalized.endsWith('.js')
        ? [normalized, normalized.slice(0, -3)]
        : [normalized];
    }).filter(Boolean)));
    const fieldTerms = Array.from(new Set([
      ...(profileData.interests || []),
      profileData.headline,
      profileData.professionalSummary,
      professionalInfo.department,
      professionalInfo.company,
      professionalInfo.careerSummary,
      ...(profileData.education || []).map((education) => education.fieldOfStudy),
      userData.headline,
      userData.bio,
    ].flatMap((value) => {
      const normalized = normalizeText(value);
      return [normalized, ...normalized.split(' ')];
    }).filter((term) =>
      term.length >= 3 && !FEED_STOP_WORDS.has(term),
    )));
    const activityTerms = getPostActivityTerms(interactedPosts);

    visiblePosts = deduplicatePosts(posts)
      .map((post) => ({
        post,
        score: scorePost(post, {
          skillTerms,
          fieldTerms,
          activityTerms,
          connectedIds: connectionSet,
        }),
      }))
      .sort((a, b) => (
        b.score - a.score ||
        new Date(b.post.publishedAt || b.post.createdAt || 0) -
          new Date(a.post.publishedAt || a.post.createdAt || 0) ||
        getEntityId(b.post._id || b.post.id).localeCompare(
          getEntityId(a.post._id || a.post.id),
        )
      ))
      .map(({ post }) => post);

    totalPosts = Math.min(total, visiblePosts.length);
    const skip = (pageNum - 1) * limitNum;
    visiblePosts = visiblePosts.slice(skip, skip + limitNum);
  } else {
    visiblePosts = deduplicatePosts(posts);
  }

  return {
    posts: visiblePosts,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total: totalPosts,
      totalPages: Math.ceil(totalPosts / limitNum) || 1,
    },
  };
};

const getMyPostMedia = async ({ userId, page = 1, limit = 24 }) => {
  const result = await postRepository.findMediaByAuthor(userId, { page, limit });

  return {
    media: result.media,
    pagination: {
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages: Math.ceil(result.total / result.limit) || 1,
    },
  };
};

const createReviewRequest = async ({ postId, userId, reason }) => {
  const post = await postRepository.findById(postId);
  if (!post) {
    throw createError('Post not found.', 404);
  }

  if (getAuthorId(post) !== userId.toString()) {
    throw createError('You are not authorized to request a review for this post.', 403);
  }
  if (!post.isBlocked) {
    throw createError('Only blocked posts can be submitted for review.', 409);
  }
  if (post.reviewRequest?.status === 'pending') {
    throw createError('A review request is already pending for this post.', 409);
  }

  const updated = await postRepository.createReviewRequest(postId, userId, reason);
  if (!updated) {
    throw createError('A review request is already pending for this post.', 409);
  }
  return updated;
};

const getPost = async ({
  postId,
  userId,
}) => getPostForViewer({ postId, userId });

const updatePost = async ({
  postId,
  userId,
  content,
  media,
  visibility,
}) => {
  const post =
    await postRepository.findById(postId);

  if (!post) {
    throw createError(
      'Post not found.',
      404,
    );
  }

  const authorId =
    getEntityId(post.authorId) ||
    getEntityId(post.author);

  if (authorId !== userId.toString()) {
    throw createError(
      'You are not authorized to update this post.',
      403,
    );
  }

  if (post.isBlocked) {
    throw createError('Blocked posts cannot be edited while a moderation review is active.', 409);
  }

  const updateData = {
    editedAt: new Date(),
  };

  if (content !== undefined) {
    updateData.content = typeof content === 'string' ? content.trim() : '';
  }
  if (media !== undefined) {
    updateData.media = media;
  }
  if (visibility !== undefined) {
    updateData.visibility = visibility;
  }

  return postRepository.updateById(postId, updateData);
};

const deletePost = async ({
  postId,
  userId,
}) => {
  const post =
    await postRepository.findById(postId);

  if (!post) {
    throw createError(
      'Post not found.',
      404,
    );
  }

  const authorId =
    getEntityId(post.authorId) ||
    getEntityId(post.author);

  if (authorId !== userId.toString()) {
    throw createError(
      'You are not authorized to delete this post.',
      403,
    );
  }

  return postRepository.deleteById(postId);
};

const likePost = async ({
  postId,
  userId,
}) => {
  const post = await getPostForViewer({ postId, userId });
  if (post.isBlocked) throw createError('Interactions are disabled for blocked posts.', 409);

  const updated =
    await postRepository.addLike(
      postId,
      userId,
    );

  return updated || post;
};

const unlikePost = async ({
  postId,
  userId,
}) => {
  const post = await getPostForViewer({ postId, userId });
  if (post.isBlocked) throw createError('Interactions are disabled for blocked posts.', 409);

  const updated =
    await postRepository.removeLike(
      postId,
      userId,
    );

  return updated || post;
};

const sharePost = async ({
  postId,
  userId,
}) => {
  const post = await getPostForViewer({ postId, userId });
  if (post.isBlocked) throw createError('Interactions are disabled for blocked posts.', 409);

  return postRepository.addShare(postId);
};

const addComment = async ({
  postId,
  userId,
  content,
}) => {
  const post = await getPostForViewer({ postId, userId });
  if (post.isBlocked) throw createError('Interactions are disabled for blocked posts.', 409);

  return postRepository.addComment(postId, {
    userId,
    content: content.trim(),
  });
};

const getComments = async ({
  postId,
  userId,
}) => {
  const post = await getPostForViewer({ postId, userId });

  return post.comments || [];
};

const deleteComment = async ({
  postId,
  commentId,
  userId,
}) => {
  const post = await getPostForViewer({ postId, userId });
  if (post.isBlocked) throw createError('Interactions are disabled for blocked posts.', 409);

  const comment = (post.comments || []).find(
    (c) => c._id.toString() === commentId.toString(),
  );

  if (!comment) {
    throw createError(
      'Comment not found.',
      404,
    );
  }

  const postAuthorId =
    getEntityId(post.authorId) ||
    getEntityId(post.author);

  const commentAuthorId =
    getEntityId(comment.userId) ||
    getEntityId(comment.user);

  const currentUserId = userId.toString();
  const isPostAuthor = postAuthorId === currentUserId;
  const isCommentAuthor = commentAuthorId === currentUserId;

  if (!isPostAuthor && !isCommentAuthor) {
    throw createError(
      'You are not authorized to delete this comment.',
      403,
    );
  }

  return postRepository.deleteComment(postId, commentId);
};

export default {
  generatePostSuggestion,
  createPost,
  getPosts,
  getMyPostMedia,
  createReviewRequest,
  getPost,
  updatePost,
  deletePost,
  likePost,
  unlikePost,
  addComment,
  getComments,
  deleteComment,
  sharePost,
};
