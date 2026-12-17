import mongoose from 'mongoose';

const { Schema } = mongoose;

const experienceSchema = new Schema(
  {
    company: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    position: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    location: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },

    startDate: {
      type: Date,
      required: true,
    },

    endDate: {
      type: Date,
      default: null,
    },

    current: {
      type: Boolean,
      default: false,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 3000,
      default: '',
    },
  },
  {
    _id: false,
  },
);

const educationSchema = new Schema(
  {
    institution: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },

    degree: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    fieldOfStudy: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },

    startDate: {
      type: Date,
      default: null,
    },

    endDate: {
      type: Date,
      default: null,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
  },
  {
    _id: false,
  },
);

const resumeSchema = new Schema(
  {
    url: {
      type: String,
      trim: true,
      default: null,
    },

    publicId: {
      type: String,
      trim: true,
      default: null,
    },

    originalName: {
      type: String,
      trim: true,
      maxlength: 255,
      default: null,
    },

    mimeType: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
    },

    size: {
      type: Number,
      min: 0,
      default: null,
    },

    uploadedAt: {
      type: Date,
      default: null,
    },
  },
  {
    _id: false,
  },
);

const projectSchema = new Schema(
  {
    name: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
    title: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
    desc: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    tech: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    role: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    tags: [{
      type: String,
      trim: true,
    }],
    url: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    link: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    repo: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    year: {
      type: String,
      trim: true,
      maxlength: 50,
      default: '',
    },
  },
  {
    _id: false,
  },
);

const achievementSchema = new Schema(
  {
    title: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
    kind: {
      type: String,
      trim: true,
      maxlength: 100,
      default: 'Award',
    },
    organization: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
    badge: {
      type: String,
      trim: true,
      maxlength: 100,
      default: 'Award',
    },
    year: {
      type: String,
      trim: true,
      maxlength: 50,
      default: '',
    },
    detail: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    issueDate: {
      type: Date,
      default: null,
    },
  },
  {
    _id: false,
  },
);

const documentSchema = new Schema(
  {
    name: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
    title: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
    kind: {
      type: String,
      trim: true,
      maxlength: 100,
      default: 'CV/Resume',
    },
    type: {
      type: String,
      trim: true,
      maxlength: 100,
      default: 'CV/Resume',
    },
    url: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    added: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    size: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    uploadedAt: {
      type: Date,
      default: null,
    },
  },
  {
    _id: false,
  },
);

const jobSeekerProfileSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
      alias: 'user',
    },

    headline: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },

    professionalSummary: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: '',
    },

    skills: [
      {
        type: String,
        trim: true,
        maxlength: 100,
      },
    ],

    languages: [
      {
        type: String,
        trim: true,
        maxlength: 100,
      },
    ],

    experience: {
      type: [experienceSchema],
      default: [],
    },

    education: {
      type: [educationSchema],
      default: [],
    },

    certifications: [
      {
        name: {
          type: String,
          required: true,
          trim: true,
          maxlength: 250,
        },
        issuer: {
          type: String,
          trim: true,
          maxlength: 250,
          default: '',
        },
        issuingOrganization: {
          type: String,
          trim: true,
          maxlength: 250,
          default: '',
        },
        credentialId: {
          type: String,
          trim: true,
          maxlength: 250,
          default: '',
        },
        issueDate: {
          type: Date,
          default: null,
        },
        expiryDate: {
          type: Date,
          default: null,
        },
        expirationDate: {
          type: Date,
          default: null,
        },
        credentialUrl: {
          type: String,
          trim: true,
          maxlength: 1000,
          default: null,
        },
      },
    ],

    portfolioUrl: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },

    githubUrl: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },

    linkedinUrl: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },

    resume: {
      type: resumeSchema,
      default: null,
    },

    extractedSkills: [
      {
        type: String,
        trim: true,
        maxlength: 100,
      },
    ],

    openToWork: {
      type: Boolean,
      default: true,
      index: true,
    },

    interests: [
      {
        type: String,
        trim: true,
        maxlength: 100,
      },
    ],

    projects: {
      type: [projectSchema],
      default: [],
    },

    achievements: {
      type: [achievementSchema],
      default: [],
    },

    documents: {
      type: [documentSchema],
      default: [],
    },

    professionalInfo: {
      department: { type: String, trim: true, default: '' },
      employeeId: { type: String, trim: true, default: '' },
      manager: { type: String, trim: true, default: '' },
      joiningDate: { type: String, trim: true, default: '' },
      employmentType: { type: String, trim: true, default: '' },
      workStatus: { type: String, trim: true, default: '' },
      company: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
      careerSummary: { type: String, trim: true, default: '' },
    },

    preferredJobTypes: [
      {
        type: String,
        enum: [
          'full_time',
          'part_time',
          'contract',
          'temporary',
          'internship',
          'freelance',
        ],
      },
    ],

    preferredWorkModes: [
      {
        type: String,
        enum: ['onsite', 'remote', 'hybrid'],
      },
    ],

    preferredLocations: [
      {
        type: String,
        trim: true,
        maxlength: 200,
      },
    ],

    expectedSalary: {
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
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

jobSeekerProfileSchema.index({ skills: 1 });
jobSeekerProfileSchema.index({ extractedSkills: 1 });
jobSeekerProfileSchema.index({ preferredJobTypes: 1 });
jobSeekerProfileSchema.index({ preferredWorkModes: 1 });

const JobSeekerProfile = mongoose.model(
  'JobSeekerProfile',
  jobSeekerProfileSchema,
);

export default JobSeekerProfile;