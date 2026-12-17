import express from 'express';

import postController from '../controllers/post.controller.js';
import authMiddleware, { optionalAuth } from '../middleware/auth.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';

import postValidator from '../validators/post.validator.js';

const router = express.Router();

router.post(
  '/ai-assist',
  authMiddleware,
  aiRateLimiter,
  validationMiddleware(postValidator.postAssistantSchema),
  postController.generatePostSuggestion,
);

// 1. Get posts feed (Public / optional auth)
router.get(
  '/',
  optionalAuth,
  validationMiddleware(
    postValidator.postQuerySchema,
    'query',
  ),
  postController.getPosts,
);

router.get(
  '/mine/media',
  authMiddleware,
  validationMiddleware(
    postValidator.postQuerySchema,
    'query',
  ),
  postController.getMyPostMedia,
);

router.get(
  '/mine',
  authMiddleware,
  validationMiddleware(
    postValidator.postQuerySchema,
    'query',
  ),
  postController.getMyPosts,
);

router.post(
  '/:postId/review-request',
  authMiddleware,
  validationMiddleware(
    postValidator.postParamsSchema,
    'params',
  ),
  validationMiddleware(
    postValidator.postReviewRequestSchema,
    'body',
  ),
  postController.createReviewRequest,
);

// 2. Create new post (Requires login)
router.post(
  '/',
  authMiddleware,
  validationMiddleware(
    postValidator.createPostSchema,
    'body',
  ),
  postController.createPost,
);

// 3. Get specific post by ID (Public / optional auth)
router.get(
  '/:postId',
  optionalAuth,
  validationMiddleware(
    postValidator.postParamsSchema,
    'params',
  ),
  postController.getPost,
);

// 4. Update post by ID (Requires login)
router.patch(
  '/:postId',
  authMiddleware,
  validationMiddleware(
    postValidator.postParamsSchema,
    'params',
  ),
  validationMiddleware(
    postValidator.updatePostSchema,
    'body',
  ),
  postController.updatePost,
);

// 5. Delete post by ID (Requires login)
router.delete(
  '/:postId',
  authMiddleware,
  validationMiddleware(
    postValidator.postParamsSchema,
    'params',
  ),
  postController.deletePost,
);

// 6. Like post (Requires login)
router.post(
  '/:postId/like',
  authMiddleware,
  validationMiddleware(
    postValidator.postParamsSchema,
    'params',
  ),
  postController.likePost,
);

// 7. Unlike post (Requires login)
router.delete(
  '/:postId/like',
  authMiddleware,
  validationMiddleware(
    postValidator.postParamsSchema,
    'params',
  ),
  postController.unlikePost,
);

router.post(
  '/:postId/unlike',
  authMiddleware,
  validationMiddleware(
    postValidator.postParamsSchema,
    'params',
  ),
  postController.unlikePost,
);

// 8. Get comments for a post (Public / optional auth)
router.get(
  '/:postId/comments',
  optionalAuth,
  validationMiddleware(
    postValidator.postParamsSchema,
    'params',
  ),
  postController.getComments,
);

// 9. Add comment to post (Requires login)
router.post(
  '/:postId/comments',
  authMiddleware,
  validationMiddleware(
    postValidator.postParamsSchema,
    'params',
  ),
  validationMiddleware(
    postValidator.addCommentSchema,
    'body',
  ),
  postController.addComment,
);

// 10. Delete comment from post (Requires login)
router.delete(
  '/:postId/comments/:commentId',
  authMiddleware,
  validationMiddleware(
    postValidator.commentParamsSchema,
    'params',
  ),
  postController.deleteComment,
);

// 11. Share post (Increment share count)
router.post(
  '/:postId/share',
  optionalAuth,
  validationMiddleware(
    postValidator.postParamsSchema,
    'params',
  ),
  postController.sharePost,
);

export default router;
