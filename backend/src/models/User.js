import mongoose from 'mongoose';

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },

    lastName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },

    userName: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      lowercase: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
      maxlength: 254,
    },

    passwordHash: {
      type: String,
      required: function () {
        return !this.googleId;
      },
      select: false,
      alias: 'password',
    },

    role: {
      type: String,
      enum: ['job_seeker', 'employer', 'admin', 'user', 'superAdmin'],
      default: 'job_seeker',
      required: true,
      index: true,
    },

    roles: {
      type: [
        {
          type: String,
          enum: ['job_seeker', 'employer', 'admin', 'user', 'superAdmin'],
        },
      ],
      default: function () {
        return this.role === 'user'
          ? ['job_seeker']
          : this.role
            ? [this.role]
            : ['job_seeker'];
      },
    },

    dismissedConnectionRecommendations: {
      type: [{
        type: Schema.Types.ObjectId,
        ref: 'User',
      }],
      default: [],
    },

    roleSelected: {
      type: Boolean,
      default: true,
    },

    sessionToken: {
      type: String,
      default: '',
    },

    lastLogin: {
      type: Date,
      default: Date.now,
      alias: 'lastLoginAt',
    },

    status: {
      type: String,
      enum: ['active', 'inactive', 'suspended', 'disabled', 'pending'],
      default: 'active',
      required: true,
      index: true,
    },

    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },

    provider: {
      type: String,
      enum: ['local', 'google'],
      default: 'local',
    },

    resetPasswordToken: {
      type: String,
      default: undefined,
    },

    resetpasswordExpiresAt: {
      type: Date,
      default: undefined,
      alias: 'resetPasswordExpiresAt',
    },

    verificationToken: {
      type: String,
      default: undefined,
    },

    verificationTokenExpiresAt: {
      type: Date,
      default: undefined,
    },

    phone: {
      type: String,
      trim: true,
      maxlength: 30,
      default: null,
    },

    profileImage: {
      type: String,
      trim: true,
      default: null,
      alias: 'Photo',
    },

    profileImagePublicId: {
      type: String,
      trim: true,
      default: null,
    },

    coverImage: {
      type: String,
      trim: true,
      default: null,
      alias: 'cover',
    },

    bio: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },

    headline: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },

    followedCompanies: {
      type: [{ type: String, trim: true, maxlength: 200 }],
      default: [],
    },

    notificationPreferences: {
      jobRecommendations: {
        type: Boolean,
        default: true,
      },
    },

    advertisementPreferences: {
      showAds: {
        type: Boolean,
        default: true,
      },
    },

    location: {
      country: {
        type: String,
        trim: true,
        maxlength: 100,
        default: '',
      },
      city: {
        type: String,
        trim: true,
        maxlength: 100,
        default: '',
      },
      address: {
        type: String,
        trim: true,
        maxlength: 500,
        default: '',
      },
    },

    emailVerified: {
      type: Boolean,
      default: false,
      index: true,
    },

    passwordChangedAt: {
      type: Date,
      default: null,
    },

    tokenVersion: {
      type: Number,
      default: 0,
      min: 0,
    },

    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

userSchema.index({ role: 1, status: 1 });
userSchema.index({ createdAt: -1 });

userSchema.pre('validate', function () {
  if (!this.userName && (this.firstName || this.email)) {
    const base = (this.firstName || this.email.split('@')[0])
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    const rand = Math.floor(1000 + Math.random() * 9000);
    this.userName = `${base}${rand}`;
  }
});

userSchema.pre('init', function (rawDoc) {
  if (rawDoc && rawDoc.password && !rawDoc.passwordHash) {
    rawDoc.passwordHash = rawDoc.password;
  }
});

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.passwordHash;
    delete ret.verificationToken;
    delete ret.resetPasswordToken;
    return ret;
  },
});

userSchema.set('toObject', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.passwordHash;
    delete ret.verificationToken;
    delete ret.resetPasswordToken;
    return ret;
  },
});

const User = mongoose.models.User || mongoose.model('User', userSchema);

export default User;
