import mongoose from 'mongoose';

const { Schema } = mongoose;

const connectionSchema = new Schema(
  {
    requesterId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    recipientId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    requester: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },

    recipient: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },

    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'blocked', 'cancelled'],
      default: 'pending',
      required: true,
      index: true,
    },

    acceptedAt: {
      type: Date,
      default: null,
    },

    rejectedAt: {
      type: Date,
      default: null,
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    blockedAt: {
      type: Date,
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

connectionSchema.pre('validate', function syncRequesterRecipient() {
  if (this.requester && !this.requesterId) {
    this.requesterId = this.requester;
  }
  if (this.requesterId && !this.requester) {
    this.requester = this.requesterId;
  }
  if (this.recipient && !this.recipientId) {
    this.recipientId = this.recipient;
  }
  if (this.recipientId && !this.recipient) {
    this.recipient = this.recipientId;
  }
});

connectionSchema.index(
  {
    requesterId: 1,
    recipientId: 1,
  },
  {
    unique: true,
  },
);

connectionSchema.index({
  recipientId: 1,
  status: 1,
  createdAt: -1,
});

connectionSchema.index({
  requesterId: 1,
  status: 1,
  createdAt: -1,
});

const Connection = mongoose.model('Connection', connectionSchema);

export default Connection;
