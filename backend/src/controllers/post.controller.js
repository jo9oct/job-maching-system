import asyncHandler from '../utils/asyncHandler.js';
import postService from '../services/post.service.js';
import { successResponse } from '../utils/response.js';

const createPost = asyncHandler(async (req, res) => {
  const post = await postService.createPost({
    authorId: req.user._id,
    content: req.body.content,
    media: req.body.media,
    visibility: req.body.visibility,
  });

  return successResponse(res, {
    statusCode: 201,
    message: post.isBlocked
      ? 'Post submitted and held for moderation.'
      : 'Post created successfully.',
    data: { post },
  });
});

const generatePostSuggestion = asyncHandler(async (req, res) => {
  const suggestion = await postService.generatePostSuggestion({
    content: req.body.content,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Post draft generated successfully.',
    data: { suggestion },
  });
});

const getPosts = asyncHandler(async (req, res) => {
  const result = await postService.getPosts({
    page: req.query.page,
    limit: req.query.limit,
    authorId: req.query.authorId,
    search: req.query.search,
    sortBy: req.query.sortBy,
    userId: req.user?._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Posts retrieved successfully.',
    data: { posts: result.posts },
    meta: { pagination: result.pagination },
  });
});

const getMyPosts = asyncHandler(async (req, res) => {
  const result = await postService.getPosts({
    page: req.query.page,
    limit: req.query.limit,
    authorId: req.user._id,
    sortBy: 'recent',
    userId: req.user._id,
    includeBlocked: true,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Your posts retrieved successfully.',
    data: { posts: result.posts },
    meta: { pagination: result.pagination },
  });
});

const getMyPostMedia = asyncHandler(async (req, res) => {
  const result = await postService.getMyPostMedia({
    userId: req.user._id,
    page: req.query.page,
    limit: req.query.limit,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Your posted media retrieved successfully.',
    data: { media: result.media },
    meta: { pagination: result.pagination },
  });
});

const createReviewRequest = asyncHandler(async (req, res) => {
  const post = await postService.createReviewRequest({
    postId: req.params.postId,
    userId: req.user._id,
    reason: req.body.reason,
  });

  return successResponse(res, {
    statusCode: 201,
    message: 'Post review request submitted successfully.',
    data: { post },
  });
});

const getPost = asyncHandler(async (req, res) => {
  const post = await postService.getPost({
    postId: req.params.postId,
    userId: req.user?._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Post retrieved successfully.',
    data: { post },
  });
});

const updatePost = asyncHandler(async (req, res) => {
  const post = await postService.updatePost({
    postId: req.params.postId,
    userId: req.user._id,
    content: req.body.content,
    media: req.body.media,
    visibility: req.body.visibility,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Post updated successfully.',
    data: { post },
  });
});

const deletePost = asyncHandler(async (req, res) => {
  const post = await postService.deletePost({
    postId: req.params.postId,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Post deleted successfully.',
    data: { post },
  });
});

const likePost = asyncHandler(async (req, res) => {
  const post = await postService.likePost({
    postId: req.params.postId,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Post liked successfully.',
    data: { post },
  });
});

const unlikePost = asyncHandler(async (req, res) => {
  const post = await postService.unlikePost({
    postId: req.params.postId,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Post unliked successfully.',
    data: { post },
  });
});

const addComment = asyncHandler(async (req, res) => {
  const post = await postService.addComment({
    postId: req.params.postId,
    userId: req.user._id,
    content: req.body.content,
  });

  return successResponse(res, {
    statusCode: 201,
    message: 'Comment added successfully.',
    data: { post },
  });
});

const getComments = asyncHandler(async (req, res) => {
  const comments = await postService.getComments({
    postId: req.params.postId,
    userId: req.user?._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Comments retrieved successfully.',
    data: { comments },
  });
});

const deleteComment = asyncHandler(async (req, res) => {
  const post = await postService.deleteComment({
    postId: req.params.postId,
    commentId: req.params.commentId,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Comment deleted successfully.',
    data: { post },
  });
});

const sharePost = asyncHandler(async (req, res) => {
  const post = await postService.sharePost({
    postId: req.params.postId,
    userId: req.user?._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Post shared successfully.',
    data: { post },
  });
});

export default {
  generatePostSuggestion,
  createPost,
  getPosts,
  getMyPosts,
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
