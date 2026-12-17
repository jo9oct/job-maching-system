import mongoose from 'mongoose';

const { Schema } = mongoose;

const subscriptionSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },

    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },

    plan: {
      type: String,
      enum: [
        'free',
        'basic',
        'pro',
        'premium',
        'enterprise',
        'monthly',
        'quarterly',
        'yearly',
      ],
      required: true,
      index: true,
    },

    status: {
      type: String,
      enum: [
        'pending',
        'active',
        'expired',
        'cancelled',
        'suspended',
      ],
      default: 'pending',
      required: true,
      index: true,
    },

    amount: {
      type: Number,
      min: 0,
      required: true,
    },

    currency: {
      type: String,
      uppercase: true,
      trim: true,
      maxlength: 10,
      default: 'ETB',
    },

    billingCycle: {
      type: String,
      enum: ['monthly', 'quarterly', 'yearly', 'lifetime'],
      default: 'monthly',
    },

    durationDays: {
      type: Number,
      default: 30,
    },

    payment: {
      type: Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
      index: true,
    },

    paymentId: {
      type: Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
      index: true,
    },

    txRef: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },

    checkoutUrl: {
      type: String,
      trim: true,
      default: null,
    },

    startDate: {
      type: Date,
      default: null,
    },

    startedAt: {
      type: Date,
      default: null,
    },

    endDate: {
      type: Date,
      default: null,
      index: true,
    },

    expiresAt: {
      type: Date,
      default: null,
    },

    activatedAt: {
      type: Date,
      default: null,
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },

    autoRenew: {
      type: Boolean,
      default: true,
    },

    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

subscriptionSchema.pre('validate', function () {
  if (this.user && !this.userId) {
    this.userId = this.user;
  }
  if (this.userId && !this.user) {
    this.user = this.userId;
  }
  if (this.payment && !this.paymentId) {
    this.paymentId = this.payment;
  }
  if (this.paymentId && !this.payment) {
    this.payment = this.paymentId;
  }
  if (this.startDate && !this.startedAt) {
    this.startedAt = this.startDate;
  }
  if (this.startedAt && !this.startDate) {
    this.startDate = this.startedAt;
  }
  if (this.endDate && !this.expiresAt) {
    this.expiresAt = this.endDate;
  }
  if (this.expiresAt && !this.endDate) {
    this.endDate = this.expiresAt;
  }
  if (!this.billingCycle) {
    if (['monthly', 'quarterly', 'yearly'].includes(this.plan)) {
      this.billingCycle = this.plan;
    } else {
      this.billingCycle = 'monthly';
    }
  }
});

subscriptionSchema.index({
  userId: 1,
  status: 1,
});

subscriptionSchema.index({
  user: 1,
  status: 1,
});

const Subscription = mongoose.model(
  'Subscription',
  subscriptionSchema,
);

export default Subscription;
