import mongoose from 'mongoose';

const { Schema } = mongoose;

const reportSchema = new Schema(
  {
    reporterId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    reporter: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },

    dedupeKey: {
      type: String,
      trim: true,
      default: undefined,
    },

    type: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },

    targetType: {
      type: String,
      enum: [
        'user',
        'job',
        'application',
        'post',
        'comment',
        'message',
        'advertisement',
        'other',
      ],
      required: true,
      index: true,
    },

    targetId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },

    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },

    urgentSafety: {
      type: Boolean,
      default: false,
      index: true,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: '',
    },

    priority: {
      type: String,
      enum: ['low', 'medium', 'normal', 'high', 'critical'],
      default: 'medium',
      index: true,
    },

    status: {
      type: String,
      enum: [
        'pending',
        'investigating',
        'reviewing',
        'resolved',
        'rejected',
        'dismissed',
      ],
      default: 'pending',
      required: true,
      index: true,
    },

    resolution: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: null,
    },

    resolvedAt: {
      type: Date,
      default: null,
    },

    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },

    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

reportSchema.pre('validate', function () {
  if (this.reporterId && !this.reporter) {
    this.reporter = this.reporterId;
  }
  if (this.reporter && !this.reporterId) {
    this.reporterId = this.reporter;
  }

  if (this.targetType && !this.type) {
    this.type = this.targetType;
  }
  if (this.type && !this.targetType) {
    this.targetType = this.type;
  }
});

reportSchema.index({
  targetType: 1,
  targetId: 1,
  status: 1,
});

reportSchema.index(
  { dedupeKey: 1 },
  { unique: true, sparse: true, name: 'uniq_reporter_content_report' },
);

reportSchema.index({
  reporterId: 1,
  createdAt: -1,
});

reportSchema.index({
  reporter: 1,
  createdAt: -1,
});

reportSchema.index({
  status: 1,
  priority: 1,
  createdAt: -1,
});

const Report = mongoose.model('Report', reportSchema);

export default Report;
