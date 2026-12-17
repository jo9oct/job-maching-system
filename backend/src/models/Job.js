import mongoose from 'mongoose';

const { Schema } = mongoose;

const jobSchema = new Schema(
  {
    employer: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    employerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },

    employerProfile: {
      type: Schema.Types.ObjectId,
      ref: 'EmployerProfile',
      required: true,
      index: true,
    },

    employerProfileId: {
      type: Schema.Types.ObjectId,
      ref: 'EmployerProfile',
      index: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },

    normalizedTitle: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20000,
    },

    requirements: [
      {
        type: String,
        trim: true,
        maxlength: 1000,
      },
    ],

    responsibilities: [
      {
        type: String,
        trim: true,
        maxlength: 1000,
      },
    ],

    skills: [
      {
        type: String,
        trim: true,
        maxlength: 100,
      },
    ],

    benefits: [
      {
        type: String,
        trim: true,
        maxlength: 1000,
      },
    ],

    employmentType: {
      type: String,
      enum: [
        'full_time',
        'part_time',
        'contract',
        'temporary',
        'internship',
        'freelance',
      ],
      required: true,
      index: true,
    },

    workMode: {
      type: String,
      enum: ['onsite', 'remote', 'hybrid'],
      required: true,
      index: true,
    },

    experienceLevel: {
      type: String,
      enum: [
        'entry',
        'junior',
        'mid',
        'senior',
        'lead',
        'executive',
      ],
      required: true,
      index: true,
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

    salary: {
      min: {
        type: Number,
        min: 0,
        default: null,
      },
      max: {
        type: Number,
        min: 0,
        default: null,
      },
      currency: {
        type: String,
        trim: true,
        uppercase: true,
        maxlength: 10,
        default: 'ETB',
      },
      period: {
        type: String,
        enum: ['hourly', 'monthly', 'yearly', 'project'],
        default: 'monthly',
      },
    },

    status: {
      type: String,
      enum: [
        'draft',
        'open',
        'published',
        'paused',
        'closed',
        'filled',
        'archived',
        'expired',
      ],
      default: 'draft',
      required: true,
      index: true,
    },

    approvalStatus: {
      type: String,
      enum: ['not_required', 'pending', 'approved', 'rejected'],
      default: 'not_required',
      index: true,
    },

    approvalRequestedAt: {
      type: Date,
      default: null,
    },

    approvalDecidedAt: {
      type: Date,
      default: null,
    },

    approvalDecisionReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },

    approvalDecidedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    isBlocked: {
      type: Boolean,
      default: false,
    },

    blockReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },

    reviewRequest: {
      reason: {
        type: String,
        trim: true,
        maxlength: 1000,
      },
      status: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
      },
      requestedAt: Date,
      decidedAt: Date,
      decisionReason: {
        type: String,
        trim: true,
        maxlength: 1000,
      },
      decidedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
      },
    },

    applicationDeadline: {
      type: Date,
      default: null,
      index: true,
    },

    vacancies: {
      type: Number,
      min: 1,
      default: 1,
    },

    openings: {
      type: Number,
      min: 1,
      default: 1,
    },

    applicationCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    viewCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    featured: {
      type: Boolean,
      default: false,
      index: true,
    },

    publishedAt: {
      type: Date,
      default: null,
      index: true,
    },

    autoCloseAt: {
      type: Date,
      default: null,
      index: true,
    },

    closedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

jobSchema.pre('init', function (raw) {
  if (raw) {
    if (!raw.employer && raw.employerId) {
      raw.employer = raw.employerId;
    }
    if (!raw.employerId && raw.employer) {
      raw.employerId = raw.employer;
    }
    if (!raw.employerProfile && raw.employerProfileId) {
      raw.employerProfile = raw.employerProfileId;
    }
    if (!raw.employerProfileId && raw.employerProfile) {
      raw.employerProfileId = raw.employerProfile;
    }
    if (raw.openings === undefined && raw.vacancies !== undefined) {
      raw.openings = raw.vacancies;
    }
    if (raw.vacancies === undefined && raw.openings !== undefined) {
      raw.vacancies = raw.openings;
    }
  }
});

jobSchema.pre('validate', function (next) {
  if (this.title && !this.normalizedTitle) {
    this.normalizedTitle = this.title.toLowerCase().trim();
  }
  if (this.employer && !this.employerId) {
    this.employerId = this.employer;
  }
  if (this.employerId && !this.employer) {
    this.employer = this.employerId;
  }
  if (this.employerProfile && !this.employerProfileId) {
    this.employerProfileId = this.employerProfile;
  }
  if (this.employerProfileId && !this.employerProfile) {
    this.employerProfile = this.employerProfileId;
  }
  if (this.openings !== undefined && this.vacancies === undefined) {
    this.vacancies = this.openings;
  }
  if (this.vacancies !== undefined && this.openings === undefined) {
    this.openings = this.vacancies;
  }
  next();
});

jobSchema.index({ employerId: 1, status: 1 });
jobSchema.index({ status: 1, publishedAt: -1 });
jobSchema.index({ status: 1, autoCloseAt: 1 });
jobSchema.index({ skills: 1 });
jobSchema.index({ workMode: 1, employmentType: 1 });
jobSchema.index({
  title: 'text',
  description: 'text',
  requirements: 'text',
  responsibilities: 'text',
  skills: 'text',
});

const Job = mongoose.model('Job', jobSchema);

export default Job;