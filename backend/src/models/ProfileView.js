import mongoose from 'mongoose';

const { Schema } = mongoose;

const profileViewSchema = new Schema(
  {
    profileId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    viewerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

profileViewSchema.index({ profileId: 1, viewerId: 1 }, { unique: true });

const ProfileView =
  mongoose.models.ProfileView || mongoose.model('ProfileView', profileViewSchema);

export default ProfileView;
