import Joi from 'joi';

const objectId = Joi.string()
  .trim()
  .pattern(/^[0-9a-fA-F]{24}$/)
  .messages({
    'string.pattern.base':
      'ID must be a valid MongoDB ObjectId.',
  });

const createPostSchema = Joi.object({
  content: Joi.string()
    .trim()
    .max(20000)
    .allow('', null)
    .optional(),

  media: Joi.array()
    .items(
      Joi.object({
        url: Joi.string().required(),
        publicId: Joi.string().trim().max(500).allow('', null).optional(),
        type: Joi.string()
          .valid('image', 'video', 'document', 'raw', 'file')
          .optional(),
        resourceType: Joi.string()
          .valid('image', 'video', 'document', 'raw', 'file')
          .optional(),
        mimeType: Joi.string().max(100).allow('', null).optional(),
        originalName: Joi.string().trim().max(255).allow('', null).optional(),
      }).unknown(true),
    )
    .max(10)
    .optional(),

  visibility: Joi.string()
    .valid('public', 'connections', 'private')
    .default('public'),
})
  .or('content', 'media')
  .messages({
    'object.missing':
      'Post must have either non-empty content or at least one media item.',
  })
  .unknown(true);

const postAssistantSchema = Joi.object({
  content: Joi.string()
    .trim()
    .max(3000)
    .allow('')
    .default(''),
}).unknown(false);

const updatePostSchema = Joi.object({
  content: Joi.string()
    .trim()
    .max(20000)
    .allow('', null)
    .optional(),

  media: Joi.array()
    .items(
      Joi.object({
        url: Joi.string().required(),
        publicId: Joi.string().trim().max(500).allow('', null).optional(),
        type: Joi.string()
          .valid('image', 'video', 'document', 'raw', 'file')
          .optional(),
        resourceType: Joi.string()
          .valid('image', 'video', 'document', 'raw', 'file')
          .optional(),
        mimeType: Joi.string().max(100).allow('', null).optional(),
        originalName: Joi.string().trim().max(255).allow('', null).optional(),
      }).unknown(true),
    )
    .max(10)
    .optional(),

  visibility: Joi.string()
    .valid('public', 'connections', 'private')
    .optional(),
}).unknown(true);

const postParamsSchema = Joi.object({
  postId: objectId.required(),
}).unknown(false);

const postReviewRequestSchema = Joi.object({
  reason: Joi.string().trim().min(10).max(1000).required(),
}).unknown(false);

const commentParamsSchema = Joi.object({
  postId: objectId.required(),
  commentId: objectId.required(),
}).unknown(false);

const addCommentSchema = Joi.object({
  content: Joi.string()
    .trim()
    .min(1)
    .max(5000)
    .required(),
}).unknown(true);

const postQuerySchema = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .default(1),

  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20),

  authorId: objectId.optional(),

  search: Joi.string().trim().optional(),

  sortBy: Joi.string()
    .valid('recent', 'relevant')
    .default('relevant'),
}).unknown(true);

export default {
  postAssistantSchema,
  createPostSchema,
  updatePostSchema,
  postParamsSchema,
  postReviewRequestSchema,
  commentParamsSchema,
  addCommentSchema,
  postQuerySchema,
};
