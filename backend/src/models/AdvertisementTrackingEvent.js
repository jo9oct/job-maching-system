import mongoose from 'mongoose';

const { Schema } = mongoose;

const advertisementTrackingEventSchema = new Schema(
  {
    advertisementId: { type: Schema.Types.ObjectId, required: true },
    source: { type: String, enum: ['advertiser', 'platform'], required: true },
    type: { type: String, enum: ['impression', 'click'], required: true },
    visitorId: { type: String, required: true, maxlength: 128 },
    day: { type: String, required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true, versionKey: false },
);

advertisementTrackingEventSchema.index(
  { advertisementId: 1, source: 1, type: 1, visitorId: 1, day: 1 },
  { unique: true },
);

export default mongoose.model('AdvertisementTrackingEvent', advertisementTrackingEventSchema);
