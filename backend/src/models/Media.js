import mongoose from 'mongoose';

const { Schema, Types } = mongoose;

const mediaSchema = new Schema(
  {
    user: {
      type: Types.ObjectId,
      ref: 'User',
      required: [true, 'Media owner is required.'],
      index: true,
    },

    publicId: {
      type: String,
      required: [true, 'Cloudinary public ID is required.'],
      trim: true,
      maxlength: 255,
    },

    url: {
      type: String,
      required: [true, 'Media URL is required.'],
      trim: true,
      validate: {
        validator(value) {
          try {
            const parsedUrl = new URL(value);

            return (
              parsedUrl.protocol === 'https:' ||
              parsedUrl.protocol === 'http:'
            );
          } catch {
            return false;
          }
        },
        message: 'Media URL must be a valid HTTP or HTTPS URL.',
      },
    },

    resourceType: {
      type: String,
      required: [true, 'Resource type is required.'],
      enum: {
        values: ['image', 'video', 'raw'],
        message: 'Resource type must be image, video, or raw.',
      },
    },

    format: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 30,
      default: null,
    },

    mimeType: {
      type: String,
      required: [true, 'MIME type is required.'],
      trim: true,
      lowercase: true,
      maxlength: 150,
    },

    originalName: {
      type: String,
      required: [true, 'Original filename is required.'],
      trim: true,
      maxlength: 255,
    },

    extractedText: {
      type: String,
      trim: true,
      maxlength: 50000,
      default: '',
    },

    textExtractionStatus: {
      type: String,
      enum: ['available', 'empty', 'failed', 'unsupported'],
      default: 'unsupported',
    },

    bytes: {
      type: Number,
      required: [true, 'File size is required.'],
      min: [0, 'File size cannot be negative.'],
      validate: {
        validator: Number.isSafeInteger,
        message: 'File size must be a safe integer.',
      },
    },

    width: {
      type: Number,
      min: [0, 'Width cannot be negative.'],
      default: null,
    },

    height: {
      type: Number,
      min: [0, 'Height cannot be negative.'],
      default: null,
    },

    duration: {
      type: Number,
      min: [0, 'Duration cannot be negative.'],
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    strict: true,
  },
);

// Efficient user media listing and newest-first sorting.
mediaSchema.index({
  user: 1,
  createdAt: -1,
});

// Efficient Cloudinary resource lookup.
mediaSchema.index(
  {
    publicId: 1,
    resourceType: 1,
  },
  {
    unique: true,
  },
);

// Export the existing model when already registered.
const Media =
  mongoose.models.Media ||
  mongoose.model('Media', mediaSchema);

export default Media;