import mongoose from 'mongoose';

const { Schema } = mongoose;

const advertisementPlacementLockSchema = new Schema(
  {
    placement: {
      type: String,
      enum: ['homepage', 'jobs', 'profile', 'feed', 'search', 'network', 'applications', 'notifications', 'sidebar'],
      required: true,
      unique: true,
    },
    owner: {
      type: String,
      default: null,
    },
    leaseUntil: {
      type: Date,
      default: () => new Date(0),
      required: true,
    },
  },
  { versionKey: false },
);

export default mongoose.model('AdvertisementPlacementLock', advertisementPlacementLockSchema);
