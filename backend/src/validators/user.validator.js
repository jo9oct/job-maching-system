import Joi from 'joi';

export const objectId = Joi.string()
  .trim()
  .pattern(/^[0-9a-fA-F]{24}$/)
  .messages({
    'string.pattern.base': 'ID must be a valid MongoDB ObjectId.',
  });

export const userIdParamsSchema = Joi.object({
  userId: objectId.required(),
});

export const updateUserSchema = Joi.object({
  firstName: Joi.string().trim().min(1).max(100),
  lastName: Joi.string().trim().min(1).max(100),
  phone: Joi.string().trim().max(30).allow('', null),
  bio: Joi.string().trim().max(2000).allow('', null),
  headline: Joi.string().trim().max(250).allow('', null),
  followedCompanies: Joi.array()
    .items(Joi.string().trim().min(1).max(200))
    .max(100)
    .unique(),
  notificationPreferences: Joi.object({
    jobRecommendations: Joi.boolean(),
  }).min(1).unknown(false),
  advertisementPreferences: Joi.object({
    showAds: Joi.boolean(),
  }).min(1).unknown(false),
  profileImage: Joi.string().trim().max(1000).allow('', null),
  coverImage: Joi.string().trim().max(1000).allow('', null),
  cover: Joi.string().trim().max(1000).allow('', null),
  location: Joi.alternatives().try(
    Joi.object({
      country: Joi.string().trim().max(100).allow('', null),
      city: Joi.string().trim().max(100).allow('', null),
      address: Joi.string().trim().max(500).allow('', null),
    }),
    Joi.string().trim().max(500).allow('', null),
  ),
}).min(1).unknown(false);

export const jobSeekerProfileSchema = Joi.object({
  headline: Joi.string().trim().max(250).allow('', null),
  professionalSummary: Joi.string().trim().max(5000).allow('', null),
  skills: Joi.array().items(Joi.string().trim().max(100)).max(100),
  languages: Joi.array().items(Joi.string().trim().max(100)).max(50),
  interests: Joi.array().items(Joi.string().trim().max(100)).max(50),
  experience: Joi.array().items(
    Joi.object({
      company: Joi.string().trim().max(200).required(),
      position: Joi.string().trim().max(200).required(),
      location: Joi.string().trim().max(200).allow('', null),
      startDate: Joi.alternatives().try(Joi.date().iso(), Joi.date(), Joi.string()).required(),
      endDate: Joi.alternatives().try(Joi.date().iso(), Joi.date(), Joi.string()).allow('', null),
      current: Joi.boolean().default(false),
      description: Joi.string().trim().max(3000).allow('', null),
    })
  ).max(50),
  education: Joi.array().items(
    Joi.object({
      institution: Joi.string().trim().max(250).required(),
      degree: Joi.string().trim().max(200).required(),
      fieldOfStudy: Joi.string().trim().max(200).allow('', null),
      startDate: Joi.alternatives().try(Joi.date().iso(), Joi.date(), Joi.string()).allow('', null),
      endDate: Joi.alternatives().try(Joi.date().iso(), Joi.date(), Joi.string()).allow('', null),
      description: Joi.string().trim().max(2000).allow('', null),
    })
  ).max(50),
  certifications: Joi.array().items(
    Joi.object({
      name: Joi.string().trim().max(250).required(),
      issuer: Joi.string().trim().max(250).allow('', null),
      issuingOrganization: Joi.string().trim().max(250).allow('', null),
      credentialId: Joi.string().trim().max(250).allow('', null),
      issueDate: Joi.alternatives().try(Joi.date().iso(), Joi.date(), Joi.string()).allow('', null),
      expiryDate: Joi.alternatives().try(Joi.date().iso(), Joi.date(), Joi.string()).allow('', null),
      expirationDate: Joi.alternatives().try(Joi.date().iso(), Joi.date(), Joi.string()).allow('', null),
      credentialUrl: Joi.string().trim().max(1000).allow('', null),
    }).unknown(true)
  ).max(50),
  projects: Joi.array().items(
    Joi.object({
      name: Joi.string().trim().max(250).allow('', null),
      title: Joi.string().trim().max(250).allow('', null),
      desc: Joi.string().trim().max(2000).allow('', null),
      description: Joi.string().trim().max(2000).allow('', null),
      tech: Joi.string().trim().max(500).allow('', null),
      role: Joi.string().trim().max(500).allow('', null),
      tags: Joi.array().items(Joi.string()).allow(null),
      url: Joi.string().trim().max(1000).allow('', null),
      link: Joi.string().trim().max(1000).allow('', null),
      repo: Joi.string().trim().max(1000).allow('', null),
      year: Joi.string().trim().max(50).allow('', null),
    }).unknown(true)
  ).max(50),
  achievements: Joi.array().items(
    Joi.object({
      title: Joi.string().trim().max(250).allow('', null),
      name: Joi.string().trim().max(250).allow('', null),
      kind: Joi.string().trim().max(100).allow('', null),
      badge: Joi.string().trim().max(100).allow('', null),
      organization: Joi.string().trim().max(250).allow('', null),
      year: Joi.string().trim().max(50).allow('', null),
      detail: Joi.string().trim().max(2000).allow('', null),
      description: Joi.string().trim().max(2000).allow('', null),
      issueDate: Joi.alternatives().try(Joi.date().iso(), Joi.date(), Joi.string()).allow('', null),
    }).unknown(true)
  ).max(50),
  documents: Joi.array().items(
    Joi.object({
      name: Joi.string().trim().max(250).allow('', null),
      title: Joi.string().trim().max(250).allow('', null),
      kind: Joi.string().trim().max(100).allow('', null),
      type: Joi.string().trim().max(100).allow('', null),
      url: Joi.string().trim().max(1000).allow('', null),
      added: Joi.string().trim().max(100).allow('', null),
      size: Joi.string().trim().max(100).allow('', null),
      uploadedAt: Joi.alternatives().try(Joi.date().iso(), Joi.date(), Joi.string()).allow('', null),
    }).unknown(true)
  ).max(50),
  professionalInfo: Joi.object({
    department: Joi.string().trim().max(200).allow('', null),
    employeeId: Joi.string().trim().max(100).allow('', null),
    manager: Joi.string().trim().max(200).allow('', null),
    joiningDate: Joi.string().trim().max(100).allow('', null),
    employmentType: Joi.string().trim().max(100).allow('', null),
    workStatus: Joi.string().trim().max(100).allow('', null),
    company: Joi.string().trim().max(200).allow('', null),
    email: Joi.string().trim().max(200).allow('', null),
    phone: Joi.string().trim().max(50).allow('', null),
    careerSummary: Joi.string().trim().max(3000).allow('', null),
  }).unknown(true),
  portfolioUrl: Joi.string().trim().max(1000).allow('', null),
  githubUrl: Joi.string().trim().max(1000).allow('', null),
  linkedinUrl: Joi.string().trim().max(1000).allow('', null),
  resume: Joi.alternatives().try(
    Joi.string().trim().max(1000),
    Joi.object({
      url: Joi.string().trim().max(1000).allow('', null),
      publicId: Joi.string().trim().max(255).allow('', null),
      originalName: Joi.string().trim().max(255).allow('', null),
      mimeType: Joi.string().trim().max(100).allow('', null),
      size: Joi.number().min(0).allow(null),
      uploadedAt: Joi.date().iso().allow(null),
    })
  ).allow(null),
  openToWork: Joi.boolean(),
  preferredJobTypes: Joi.array().items(
    Joi.string().valid(
      'full_time',
      'part_time',
      'contract',
      'temporary',
      'internship',
      'freelance',
    )
  ),
  preferredWorkModes: Joi.array().items(
    Joi.string().valid('onsite', 'remote', 'hybrid')
  ),
  preferredLocations: Joi.array().items(Joi.string().trim().max(200)),
  expectedSalary: Joi.object({
    min: Joi.number().min(0).allow(null),
    max: Joi.number().min(0).allow(null),
    currency: Joi.string().trim().max(10).default('ETB'),
  }),
}).min(1).unknown(false);

export const employerProfileSchema = Joi.object({
  companyName: Joi.string().trim().min(1).max(250),
  description: Joi.string().trim().max(5000).allow('', null),
  companyDescription: Joi.string().trim().max(5000).allow('', null),
  companyLogo: Joi.string().trim().max(1000).allow('', null),
  companyCoverImage: Joi.string().trim().max(1000).allow('', null),
  industry: Joi.string().trim().max(150).allow('', null),
  companySize: Joi.string().valid(
    '1-10',
    '11-50',
    '51-200',
    '201-500',
    '501-1000',
    '1001-5000',
    '5001-10000',
    '501-10000',
    '10000+',
  ).allow('', null),
  website: Joi.string().trim().max(1000).allow('', null),
  location: Joi.alternatives().try(
    Joi.object({
      country: Joi.string().trim().max(100).allow('', null),
      city: Joi.string().trim().max(100).allow('', null),
      address: Joi.string().trim().max(500).allow('', null),
    }),
    Joi.string().trim().max(500).allow('', null),
  ),
  foundedYear: Joi.number().integer().min(1800).max(new Date().getFullYear()).allow(null),
}).min(1).unknown(false);

export default {
  objectId,
  userIdParamsSchema,
  updateUserSchema,
  jobSeekerProfileSchema,
  employerProfileSchema,
};