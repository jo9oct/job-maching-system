import mongoose from 'mongoose';

const { Schema } = mongoose;

const notificationSchema = new Schema(
  {
    recipientId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },

    senderId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    type: {
      type: String,
      enum: [
        'application',
        'connection',
        'message',
        'payment',
        'subscription',
        'job',
        'recommendation',
        'system',
        'post',
        'advertisement',
        'application_received',
        'application_created',
        'application_status_changed',
        'connection_request',
        'connection_accepted',
        'new_message',
        'new_post',
        'job_recommendation',
        'payment_success',
        'payment_failed',
        'subscription_activated',
        'subscription_expired',
        'welcome',
        'general',
      ],
      required: true,
      index: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },

    resourceType: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },

    resourceId: {
      type: Schema.Types.ObjectId,
      default: null,
      index: true,
    },

    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },

    data: {
      type: Schema.Types.Mixed,
      default: {},
    },

    readAt: {
      type: Date,
      default: null,
      index: true,
    },

    expiresAt: {
      type: Date,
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

notificationSchema.virtual('isRead').get(function () {
  return Boolean(this.readAt);
});

notificationSchema.pre('validate', function () {
  if (this.recipientId && !this.user) {
    this.user = this.recipientId;
  }
  if (this.user && !this.recipientId) {
    this.recipientId = this.user;
  }
  if (this.metadata && (!this.data || Object.keys(this.data).length === 0)) {
    this.data = this.metadata;
  }
  if (this.data && (!this.metadata || Object.keys(this.metadata).length === 0)) {
    this.metadata = this.data;
  }
});

notificationSchema.index({
  recipientId: 1,
  readAt: 1,
  createdAt: -1,
});

notificationSchema.index({
  recipientId: 1,
  createdAt: -1,
});

notificationSchema.index({
  user: 1,
  readAt: 1,
  createdAt: -1,
});

notificationSchema.index({
  user: 1,
  createdAt: -1,
});

const Notification = mongoose.model(
  'Notification',
  notificationSchema,
);

export default Notification;
