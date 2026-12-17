import mongoose from 'mongoose';

const { Schema } = mongoose;

const messageSchema = new Schema(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      default: null,
      index: true,
    },

    senderId: {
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

    sender: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },

    recipient: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },

    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000,
    },

    messageType: {
      type: String,
      enum: ['text', 'image', 'file', 'system'],
      default: 'text',
      required: true,
    },

    replyTo: {
      type: Schema.Types.ObjectId,
      ref: 'Message',
      default: null,
      index: true,
    },

    attachment: {
      url: {
        type: String,
        trim: true,
        default: null,
      },
      publicId: {
        type: String,
        trim: true,
        default: null,
      },
      name: {
        type: String,
        trim: true,
        maxlength: 255,
        default: null,
      },
      mimeType: {
        type: String,
        trim: true,
        maxlength: 100,
        default: null,
      },
      size: {
        type: Number,
        min: 0,
        default: null,
      },
    },

    readAt: {
      type: Date,
      default: null,
      index: true,
    },

    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },

    deletedFor: {
      type: [{
        type: Schema.Types.ObjectId,
        ref: 'User',
      }],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

messageSchema.pre('validate', function syncSenderRecipient() {
  if (this.sender && !this.senderId) {
    this.senderId = this.sender;
  }
  if (this.senderId && !this.sender) {
    this.sender = this.senderId;
  }
  if (this.recipient && !this.recipientId) {
    this.recipientId = this.recipient;
  }
  if (this.recipientId && !this.recipient) {
    this.recipient = this.recipientId;
  }
});

messageSchema.index({
  senderId: 1,
  recipientId: 1,
  createdAt: -1,
});

messageSchema.index({
  recipientId: 1,
  readAt: 1,
  createdAt: -1,
});

messageSchema.index({
  conversationId: 1,
  createdAt: 1,
});

const Message = mongoose.model('Message', messageSchema);

export default Message;
