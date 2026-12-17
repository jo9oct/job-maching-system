import mongoose from 'mongoose';

const { Schema } = mongoose;

const featureUsageSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    feature: {
      type: String,
      required: true,
      trim: true,
    },
    periodKey: {
      type: String,
      required: true,
      trim: true,
    },
    count: {
      type: Number,
      min: 0,
      default: 0,
    },
    resourceIds: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

featureUsageSchema.index(
  { userId: 1, feature: 1, periodKey: 1 },
  { unique: true },
);

export default mongoose.model('FeatureUsage', featureUsageSchema);
