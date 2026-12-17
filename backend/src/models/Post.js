import mongoose from 'mongoose';

const { Schema } = mongoose;

const mediaSchema = new Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },

    publicId: {
      type: String,
      trim: true,
      default: null,
    },

    resourceType: {
      type: String,
      enum: ['image', 'video', 'raw', 'file', 'document'],
      default: 'image',
    },

    type: {
      type: String,
      enum: ['image', 'video', 'raw', 'file', 'document'],
      default: 'image',
    },

    mimeType: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },

    originalName: {
      type: String,
      trim: true,
      maxlength: 255,
      default: '',
    },
  },
  {
    _id: false,
  },
);

const commentSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },
  },
  {
    timestamps: true,
  },
);

const postSchema = new Schema(
  {
    authorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    author: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },

    content: {
      type: String,
      trim: true,
      maxlength: 20000,
      default: '',
    },

    media: {
      type: [mediaSchema],
      default: [],
    },

    visibility: {
      type: String,
      enum: ['public', 'connections', 'private'],
      default: 'public',
      required: true,
      index: true,
    },

    likes: [
      {
        type: Schema.Types.ObjectId,
        ref: 'User',
        index: true,
      },
    ],

    likesCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    comments: {
      type: [commentSchema],
      default: [],
    },

    commentsCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    sharesCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    publishedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },

    editedAt: {
      type: Date,
      default: null,
    },

    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },

    moderationReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },

    moderationStatus: {
      type: String,
      enum: ['removed', 'restored'],
      default: null,
    },

    isBlocked: {
      type: Boolean,
      default: false,
      index: true,
    },

    blockReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },

    blockedAt: {
      type: Date,
      default: null,
    },

    blockedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    reviewRequest: {
      reason: {
        type: String,
        trim: true,
        maxlength: 1000,
      },
      status: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
      },
      requestedAt: Date,
      decidedAt: Date,
      decisionReason: {
        type: String,
        trim: true,
        maxlength: 1000,
      },
      decidedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
      },
    },

    moderatedAt: {
      type: Date,
      default: null,
    },

    moderatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

postSchema.pre('validate', function syncAuthor() {
  if (this.author && !this.authorId) {
    this.authorId = this.author;
  }
  if (this.authorId && !this.author) {
    this.author = this.authorId;
  }
  if (Array.isArray(this.likes)) {
    this.likesCount = this.likes.length;
  }
  if (Array.isArray(this.comments)) {
    this.commentsCount = this.comments.length;
  }
});

postSchema.index({
  authorId: 1,
  createdAt: -1,
});

postSchema.index({
  author: 1,
  createdAt: -1,
});

postSchema.index({
  visibility: 1,
  publishedAt: -1,
});

postSchema.index({
  content: 'text',
});

postSchema.index({
  'comments._id': 1,
});

const Post = mongoose.model('Post', postSchema);

export default Post;
