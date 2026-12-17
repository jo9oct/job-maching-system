import mongoose from 'mongoose';

const { Schema } = mongoose;

const jobApplicationSchema = new Schema(
  {
    job: {
      type: Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
      index: true,
    },

    jobId: {
      type: Schema.Types.ObjectId,
      ref: 'Job',
      index: true,
    },

    applicant: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    applicantId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },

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

    resumeUrl: {
      type: String,
      trim: true,
      default: null,
    },

    resumePublicId: {
      type: String,
      trim: true,
      default: null,
    },

    resume: {
      fileName: {
        type: String,
        trim: true,
        default: '',
      },
      originalName: {
        type: String,
        trim: true,
        default: '',
      },
      mimeType: {
        type: String,
        trim: true,
        default: '',
      },
      size: {
        type: Number,
        default: null,
      },
      text: {
        type: String,
        trim: true,
        default: '',
      },
      extractedText: {
        type: String,
        trim: true,
        default: '',
      },
    },

    coverLetter: {
      type: String,
      trim: true,
      maxlength: 10000,
      default: '',
    },

    status: {
      type: String,
      enum: [
        'submitted',
        'reviewing',
        'shortlisted',
        'interview',
        'accepted',
        'offered',
        'hired',
        'rejected',
        'withdrawn',
      ],
      default: 'submitted',
      required: true,
      index: true,
    },

    aiScreening: {
      score: {
        type: Number,
        min: 0,
        max: 100,
        default: null,
      },

      summary: {
        type: String,
        maxlength: 5000,
        default: null,
      },

      matchedSkills: {
        type: [String],
        default: [],
      },

      missingSkills: {
        type: [String],
        default: [],
      },

      processedAt: {
        type: Date,
        default: null,
      },
    },

    notes: {
      type: String,
      trim: true,
      maxlength: 10000,
      default: '',
    },

    employerNotes: {
      type: String,
      trim: true,
      maxlength: 10000,
      default: '',
    },

    interviewAt: {
      type: Date,
      default: null,
    },

    appliedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },

    reviewedAt: {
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

jobApplicationSchema.pre('init', function (raw) {
  if (raw) {
    if (!raw.job && raw.jobId) raw.job = raw.jobId;
    if (!raw.jobId && raw.job) raw.jobId = raw.job;
    if (!raw.applicant && raw.applicantId) raw.applicant = raw.applicantId;
    if (!raw.applicantId && raw.applicant) raw.applicantId = raw.applicant;
    if (!raw.employer && raw.employerId) raw.employer = raw.employerId;
    if (!raw.employerId && raw.employer) raw.employerId = raw.employer;
    if (!raw.notes && raw.employerNotes) raw.notes = raw.employerNotes;
    if (!raw.employerNotes && raw.notes) raw.employerNotes = raw.notes;
  }
});

jobApplicationSchema.pre('validate', function (next) {
  if (this.job && !this.jobId) this.jobId = this.job;
  if (this.jobId && !this.job) this.job = this.jobId;
  if (this.applicant && !this.applicantId) this.applicantId = this.applicant;
  if (this.applicantId && !this.applicant) this.applicant = this.applicantId;
  if (this.employer && !this.employerId) this.employerId = this.employer;
  if (this.employerId && !this.employer) this.employer = this.employerId;
  if (this.notes && !this.employerNotes) this.employerNotes = this.notes;
  if (this.employerNotes && !this.notes) this.notes = this.employerNotes;
  next();
});

jobApplicationSchema.index(
  { job: 1, applicant: 1 },
  { unique: true, sparse: true },
);

jobApplicationSchema.index({
  employerId: 1,
  status: 1,
  createdAt: -1,
});

jobApplicationSchema.index({
  employer: 1,
  status: 1,
  createdAt: -1,
});

jobApplicationSchema.index({
  applicantId: 1,
  status: 1,
  createdAt: -1,
});

jobApplicationSchema.index({
  applicant: 1,
  status: 1,
  createdAt: -1,
});

const JobApplication = mongoose.model(
  'JobApplication',
  jobApplicationSchema,
);

export default JobApplication;
