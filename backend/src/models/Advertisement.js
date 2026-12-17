import mongoose from 'mongoose';

const { Schema } = mongoose;

const advertisementSchema = new Schema(
  {
    advertiserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    advertiser: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },

    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },

    mediaUrl: {
      type: String,
      trim: true,
      default: null,
    },

    image: {
      type: String,
      trim: true,
      default: null,
    },

    mediaPublicId: {
      type: String,
      trim: true,
      default: null,
    },

    targetUrl: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: null,
    },

    placement: {
      type: String,
      enum: [
        'homepage',
        'jobs',
        'profile',
        'feed',
        'search',
        'network',
        'applications',
        'notifications',
        'sidebar',
      ],
      default: 'feed',
      required: true,
      index: true,
    },

    status: {
      type: String,
      enum: [
        'draft',
        'pending_payment',
        'payment_failed',
        'pending_approval',
        'scheduled',
        'active',
        'paused',
        'completed',
        'expired',
        'rejected',
        'cancelled',
      ],
      default: 'draft',
      required: true,
      index: true,
    },

    budget: {
      type: Number,
      required: true,
      min: 0,
    },

    baseBudget: {
      type: Number,
      min: 0,
      default: null,
    },

    proDiscountPercent: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },

    discountAmount: {
      type: Number,
      min: 0,
      default: 0,
    },

    packageDays: {
      type: Number,
      enum: [7, 15, 30],
      required: true,
    },

    paymentStatus: {
      type: String,
      enum: ['unpaid', 'pending', 'verified', 'failed'],
      default: 'unpaid',
      required: true,
      index: true,
    },

    checkoutStartedAt: {
      type: Date,
      default: null,
    },

    checkoutAttemptId: {
      type: String,
      default: null,
    },

    approvedAt: {
      type: Date,
      default: null,
      index: true,
    },

    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    scheduleConflict: {
      type: Boolean,
      default: false,
    },

    spentAmount: {
      type: Number,
      min: 0,
      default: 0,
    },

    amountSpent: {
      type: Number,
      min: 0,
      default: 0,
    },

    currency: {
      type: String,
      uppercase: true,
      trim: true,
      maxlength: 10,
      default: 'ETB',
    },

    startsAt: {
      type: Date,
      required: true,
      index: true,
    },

    startDate: {
      type: Date,
      index: true,
    },

    endsAt: {
      type: Date,
      required: true,
      index: true,
    },

    endDate: {
      type: Date,
      index: true,
    },

    impressions: {
      type: Number,
      min: 0,
      default: 0,
    },

    clicks: {
      type: Number,
      min: 0,
      default: 0,
    },

    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },

    paymentId: {
      type: Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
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

advertisementSchema.index({ placement: 1, status: 1, startDate: 1, endDate: 1 });

advertisementSchema.pre('validate', function () {
  if (this.advertiserId && !this.advertiser) {
    this.advertiser = this.advertiserId;
  }
  if (this.advertiser && !this.advertiserId) {
    this.advertiserId = this.advertiser;
  }

  if (this.startDate && !this.startsAt) {
    this.startsAt = this.startDate;
  }
  if (this.startsAt && !this.startDate) {
    this.startDate = this.startsAt;
  }

  if (this.endDate && !this.endsAt) {
    this.endsAt = this.endDate;
  }
  if (this.endsAt && !this.endDate) {
    this.endDate = this.endsAt;
  }

  if (this.image && !this.mediaUrl) {
    this.mediaUrl = this.image;
  }
  if (this.mediaUrl && !this.image) {
    this.image = this.mediaUrl;
  }

  if (this.spentAmount !== undefined && this.amountSpent === 0) {
    this.amountSpent = this.spentAmount;
  }
  if (this.amountSpent !== undefined && this.spentAmount === 0) {
    this.spentAmount = this.amountSpent;
  }
});

advertisementSchema.index({
  advertiserId: 1,
  status: 1,
  createdAt: -1,
});

advertisementSchema.index({
  advertiser: 1,
  status: 1,
  createdAt: -1,
});

advertisementSchema.index({
  status: 1,
  startsAt: 1,
  endsAt: 1,
});

advertisementSchema.index({
  status: 1,
  startDate: 1,
  endDate: 1,
});

const Advertisement = mongoose.model(
  'Advertisement',
  advertisementSchema,
);

export default Advertisement;
