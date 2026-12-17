import mongoose from 'mongoose';

const { Schema } = mongoose;

const paymentSchema = new Schema(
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

    subscription: {
      type: Schema.Types.ObjectId,
      ref: 'Subscription',
      default: null,
      index: true,
    },

    subscriptionId: {
      type: Schema.Types.ObjectId,
      ref: 'Subscription',
      default: null,
      index: true,
    },

    txRef: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
      maxlength: 255,
    },

    chapaTransactionId: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },

    chapaReference: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },

    paymentMethod: {
      type: String,
      trim: true,
      default: null,
    },

    checkoutUrl: {
      type: String,
      trim: true,
      default: null,
    },

    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    currency: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      maxlength: 10,
      default: 'ETB',
    },

    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },

    paymentType: {
      type: String,
      enum: ['subscription', 'advertisement', 'other'],
      default: 'other',
      index: true,
    },

    status: {
      type: String,
      enum: [
        'pending',
        'processing',
        'successful',
        'success',
        'completed',
        'failed',
        'cancelled',
        'refunded',
      ],
      default: 'pending',
      required: true,
      index: true,
    },

    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'failed'],
      default: 'pending',
      required: true,
      index: true,
    },

    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },

    providerResponse: {
      type: Schema.Types.Mixed,
      default: {},
    },

    initiatedAt: {
      type: Date,
      default: Date.now,
    },

    completedAt: {
      type: Date,
      default: null,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

paymentSchema.pre('validate', function () {
  if (this.user && !this.userId) {
    this.userId = this.user;
  }
  if (this.userId && !this.user) {
    this.user = this.userId;
  }
  if (this.subscription && !this.subscriptionId) {
    this.subscriptionId = this.subscription;
  }
  if (this.subscriptionId && !this.subscription) {
    this.subscription = this.subscriptionId;
  }
  if (!this.paymentType) {
    this.paymentType = 'other';
  }
});

paymentSchema.index({
  userId: 1,
  status: 1,
  createdAt: -1,
});

paymentSchema.index({
  user: 1,
  status: 1,
  createdAt: -1,
});

paymentSchema.index({
  status: 1,
  verificationStatus: 1,
});

const Payment = mongoose.model('Payment', paymentSchema);

export default Payment;
