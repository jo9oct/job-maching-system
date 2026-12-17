import mongoose from 'mongoose';

const { Schema } = mongoose;

const employerProfileSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
      alias: 'user',
    },

    companyName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },

    normalizedCompanyName: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },

    companyLogo: {
      type: String,
      trim: true,
      default: null,
    },

    companyCoverImage: {
      type: String,
      trim: true,
      default: null,
    },

    companyLogoPublicId: {
      type: String,
      trim: true,
      default: null,
    },

    industry: {
      type: String,
      trim: true,
      maxlength: 150,
      default: '',
    },

    companySize: {
      type: String,
      enum: [
        '1-10',
        '11-50',
        '51-200',
        '201-500',
        '501-1000',
        '1001-5000',
        '5001-10000',
        '10000+',
      ],
      default: null,
    },

    website: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: '',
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

    foundedYear: {
      type: Number,
      min: 1800,
      max: new Date().getFullYear(),
      default: null,
    },

    verified: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

employerProfileSchema.pre('validate', function (next) {
  if (this.companyName && !this.normalizedCompanyName) {
    this.normalizedCompanyName = this.companyName.toLowerCase().trim();
  }
  next();
});

employerProfileSchema.index({
  companyName: 'text',
  industry: 'text',
  description: 'text',
});

const EmployerProfile = mongoose.model(
  'EmployerProfile',
  employerProfileSchema,
);

export default EmployerProfile;