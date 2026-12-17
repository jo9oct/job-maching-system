import mongoose from 'mongoose';

const { Schema } = mongoose;

const aiRecommendationSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },

    type: {
      type: String,
      enum: [
        'job',
        'candidate',
        'skill',
        'profile',
        'career',
      ],
      default: 'job',
      required: true,
      index: true,
    },

    targetId: {
      type: Schema.Types.ObjectId,
      default: null,
      index: true,
    },

    job: {
      type: Schema.Types.ObjectId,
      ref: 'Job',
      default: null,
      index: true,
    },

    score: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },

    reason: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: '',
    },

    matchedSkills: {
      type: [String],
      default: [],
    },

    missingSkills: {
      type: [String],
      default: [],
    },

    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },

    model: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },

    generatedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },

    expiresAt: {
      type: Date,
      default: null,
    },

    status: {
      type: String,
      enum: ['active', 'dismissed', 'expired'],
      default: 'active',
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

aiRecommendationSchema.pre('init', function (raw) {
  if (raw) {
    if (!raw.user && raw.userId) raw.user = raw.userId;
    if (!raw.userId && raw.user) raw.userId = raw.user;
    if (!raw.job && raw.targetId) raw.job = raw.targetId;
    if (!raw.targetId && raw.job) raw.targetId = raw.job;
  }
});

aiRecommendationSchema.pre('validate', function (next) {
  if (this.user && !this.userId) this.userId = this.user;
  if (this.userId && !this.user) this.user = this.userId;
  if (this.job && !this.targetId) this.targetId = this.job;
  if (this.targetId && !this.job) this.job = this.targetId;
  next();
});

aiRecommendationSchema.index({
  userId: 1,
  type: 1,
  status: 1,
  createdAt: -1,
});

aiRecommendationSchema.index({
  user: 1,
  type: 1,
  status: 1,
  createdAt: -1,
});

const AIRecommendation = mongoose.model(
  'AIRecommendation',
  aiRecommendationSchema,
);

export default AIRecommendation;
