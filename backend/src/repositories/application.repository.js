import mongoose from 'mongoose';
import JobApplication from '../models/JobApplication.js';

const create = async (applicationData) => {
  return JobApplication.create(applicationData);
};

const findById = async (applicationId) => {
  return JobApplication.findById(applicationId)
    .populate({
      path: 'job',
      select:
        'title description requirements responsibilities skills employer employerProfile status location employmentType workMode experienceLevel education',
      populate: [
        {
          path: 'employer',
          select: 'firstName lastName email avatarUrl',
        },
        {
          path: 'employerProfile',
          select:
            'companyName companyDescription industry logo website',
        },
      ],
    })
    .populate({
      path: 'applicant',
      select:
        'firstName lastName email phone avatarUrl role',
    });
};

const findByJobAndApplicant = async (
  jobId,
  applicantId,
) => {
  return JobApplication.findOne({
    $and: [
      { $or: [{ job: jobId }, { jobId }] },
      { $or: [{ applicant: applicantId }, { applicantId }] },
    ],
  });
};

const findApplicantIdsByJob = async (jobId, { limit = 100 } = {}) => {
  const jobObjectId = new mongoose.Types.ObjectId(jobId);
  const applications = await JobApplication.aggregate([
    {
      $match: {
        $or: [{ job: jobObjectId }, { jobId: jobObjectId }],
      },
    },
    {
      $project: {
        applicantId: { $ifNull: ['$applicant', '$applicantId'] },
        createdAt: 1,
      },
    },
    {
      $match: {
        applicantId: { $ne: null },
      },
    },
    {
      $group: {
        _id: '$applicantId',
        lastAppliedAt: { $max: '$createdAt' },
      },
    },
    { $sort: { lastAppliedAt: -1 } },
    { $limit: Math.max(1, Math.min(Number(limit) || 100, 100)) },
    { $project: { _id: 1 } },
  ]);

  return applications.map(({ _id }) => _id.toString());
};

const findByApplicant = async ({
  applicantId,
  filter = {},
  skip,
  limit,
  sort,
}) => {
  return JobApplication.find({
    $or: [{ applicant: applicantId }, { applicantId }],
    ...filter,
  })
    .populate({
      path: 'job',
      select:
        'title employer employerProfile status location employmentType workMode salary applicationDeadline',
      populate: [
        {
          path: 'employer',
          select: 'firstName lastName avatarUrl',
        },
        {
          path: 'employerProfile',
          select:
            'companyName industry logo website',
        },
      ],
    })
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .lean();
};

const countByApplicant = async (
  applicantId,
  filter = {},
) => {
  return JobApplication.countDocuments({
    $or: [{ applicant: applicantId }, { applicantId }],
    ...filter,
  });
};

const findEmployerApplications = async ({
  employerId,
  filter = {},
  skip,
  limit,
  sort,
}) => {
  return JobApplication.find({
    $or: [{ employer: employerId }, { employerId }],
    ...filter,
  })
    .populate({
      path: 'job',
      select:
        'title description requirements responsibilities skills employer employerProfile status location employmentType workMode experienceLevel education',
      populate: [
        {
          path: 'employer',
          select: 'firstName lastName avatarUrl',
        },
        {
          path: 'employerProfile',
          select:
            'companyName industry logo website',
        },
      ],
    })
    .populate({
      path: 'applicant',
      select:
        'firstName lastName email phone avatarUrl role',
    })
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .lean();
};

const countEmployerApplications = async (
  employerId,
  filter = {},
) => {
  return JobApplication.countDocuments({
    $or: [{ employer: employerId }, { employerId }],
    ...filter,
  });
};

const findByIdForApplicant = async (
  applicationId,
  applicantId,
) => {
  return JobApplication.findOne({
    _id: applicationId,
    $or: [{ applicant: applicantId }, { applicantId }],
  })
    .populate({
      path: 'job',
      select:
        'title employer employerProfile status location employmentType workMode',
    })
    .populate({
      path: 'applicant',
      select:
        'firstName lastName email phone avatarUrl role',
    });
};

const findByIdForEmployer = async (
  applicationId,
  employerId,
) => {
  return JobApplication.findOne({
    _id: applicationId,
    $or: [{ employer: employerId }, { employerId }],
  })
    .populate({
      path: 'job',
      select:
        'title employer employerProfile status location employmentType workMode',
    })
    .populate({
      path: 'applicant',
      select:
        'firstName lastName email phone avatarUrl role',
    });
};

const updateById = async (
  applicationId,
  updateData,
) => {
  return JobApplication.findByIdAndUpdate(
    applicationId,
    {
      $set: updateData,
    },
    {
      new: true,
      runValidators: true,
    },
  )
    .populate({
      path: 'job',
      select:
        'title employer employerProfile status location employmentType workMode',
    })
    .populate({
      path: 'applicant',
      select:
        'firstName lastName email phone avatarUrl role',
    });
};

export default {
  create,
  findById,
  findByJobAndApplicant,
  findApplicantIdsByJob,
  findByApplicant,
  countByApplicant,
  findEmployerApplications,
  countEmployerApplications,
  findByIdForApplicant,
  findByIdForEmployer,
  updateById,
};
