import mongoose from 'mongoose';

const { Schema } = mongoose;

const platformAdvertisementSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    imageUrl: { type: String, trim: true, default: null, maxlength: 2000 },
    targetUrl: { type: String, required: true, trim: true, maxlength: 2000 },
    placement: {
      type: String,
      enum: ['homepage', 'jobs', 'profile', 'feed', 'search', 'network', 'applications', 'notifications', 'sidebar'],
      required: true,
      index: true,
    },
    status: { type: String, enum: ['active', 'paused', 'expired'], default: 'active', index: true },
    startsAt: { type: Date, required: true, index: true },
    endsAt: { type: Date, required: true, index: true },
    impressions: { type: Number, min: 0, default: 0 },
    clicks: { type: Number, min: 0, default: 0 },
  },
  { timestamps: true, versionKey: false },
);

platformAdvertisementSchema.index({ status: 1, placement: 1, startsAt: 1, endsAt: 1 });

export default mongoose.model('PlatformAdvertisement', platformAdvertisementSchema);
