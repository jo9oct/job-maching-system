import mongoose from 'mongoose';

const { Schema } = mongoose;

const systemSettingSchema = new Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 250,
      index: true,
    },

    value: {
      type: Schema.Types.Mixed,
      required: true,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },

    category: {
      type: String,
      trim: true,
      maxlength: 100,
      default: 'general',
      index: true,
    },

    isPublic: {
      type: Boolean,
      default: false,
      index: true,
    },

    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

systemSettingSchema.index({
  category: 1,
  isPublic: 1,
});

const SystemSetting = mongoose.model(
  'SystemSetting',
  systemSettingSchema,
);

export default SystemSetting;