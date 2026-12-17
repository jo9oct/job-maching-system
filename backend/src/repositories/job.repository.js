import Job from '../models/Job.js';

const create = async (jobData) => {
  return Job.create(jobData);
};

const findById = async (jobId) => {
  const job = await Job.findById(jobId)
    .populate({
      path: 'employer',
      select: 'firstName lastName avatarUrl',
    })
    .populate({
      path: 'employerProfile',
      select:
        'companyName companyDescription industry website logo location verified',
    });

  if (!job) {
    return null;
  }

  if (!job.employer && job.employerId) {
    job.employer = job.employerId;
    await job.populate({
      path: 'employer',
      select: 'firstName lastName avatarUrl',
    });
  }

  if (!job.employerProfile && job.employerProfileId) {
    job.employerProfile = job.employerProfileId;
    await job.populate({
      path: 'employerProfile',
      select:
        'companyName companyDescription industry website logo location verified',
    });
  }

  return job;
};

const findByIdForOwner = async (
  jobId,
  employerId,
) => {
  return Job.findOne({
    _id: jobId,
    $or: [
      { employer: employerId },
      { employerId: employerId },
    ],
  });
};

const updateByIdForOwner = async (
  jobId,
  employerId,
  updateData,
) => {
  return Job.findOneAndUpdate(
    {
      _id: jobId,
      $or: [
        { employer: employerId },
        { employerId: employerId },
      ],
    },
    {
      $set: updateData,
    },
    {
      new: true,
      runValidators: true,
    },
  )
    .populate({
      path: 'employer',
      select: 'firstName lastName email avatarUrl',
    })
    .populate({
      path: 'employerProfile',
      select:
        'companyName companyDescription industry website logo location verified',
    });
};

const setBlocked = async (jobId, isBlocked, reason) => {
  const update = { $set: { isBlocked } };
  if (isBlocked) {
    update.$set.blockReason = reason;
    update.$unset = { reviewRequest: 1 };
  }

  return Job.findByIdAndUpdate(
    jobId,
    update,
    {
      new: true,
      runValidators: true,
    },
  );
};

const createReviewRequest = async (jobId, employerId, reason) => {
  return Job.findOneAndUpdate(
    {
      _id: jobId,
      isBlocked: true,
      'reviewRequest.status': { $ne: 'pending' },
      $or: [{ employer: employerId }, { employerId }],
    },
    {
      $set: {
        'reviewRequest.reason': reason,
        'reviewRequest.status': 'pending',
        'reviewRequest.requestedAt': new Date(),
      },
      $unset: {
        'reviewRequest.decidedAt': 1,
        'reviewRequest.decisionReason': 1,
        'reviewRequest.decidedBy': 1,
      },
    },
    {
      new: true,
      runValidators: true,
    },
  );
};

const decideReviewRequest = async (
  jobId,
  decision,
  decisionReason,
  adminId,
) => {
  const approved = decision === 'approve';
  return Job.findOneAndUpdate(
    {
      _id: jobId,
      isBlocked: true,
      'reviewRequest.status': 'pending',
    },
    {
      $set: {
        isBlocked: !approved,
        'reviewRequest.status': approved ? 'approved' : 'rejected',
        'reviewRequest.decidedAt': new Date(),
        'reviewRequest.decisionReason': decisionReason || '',
        'reviewRequest.decidedBy': adminId,
      },
    },
    {
      new: true,
      runValidators: true,
    },
  );
};

const decideApproval = async (jobId, updates, adminId) => {
  return Job.findOneAndUpdate(
    { _id: jobId, approvalStatus: 'pending' },
    {
      $set: {
        ...updates,
        approvalDecidedBy: adminId,
        approvalDecidedAt: new Date(),
      },
    },
    { new: true, runValidators: true },
  )
    .populate('employer', 'firstName lastName email avatarUrl')
    .populate('employerProfile', 'companyName companyDescription industry website logo location verified');
};

const expireOpenJobs = async (now = new Date()) => {
  const result = await Job.updateMany(
    {
      status: { $in: ['open', 'published'] },
      autoCloseAt: { $lte: now },
    },
    {
      $set: {
        status: 'expired',
        closedAt: now,
      },
    },
  );
  return result.modifiedCount || 0;
};

const deleteByIdForOwner = async (
  jobId,
  employerId,
) => {
  return Job.findOneAndDelete({
    _id: jobId,
    $or: [
      { employer: employerId },
      { employerId: employerId },
    ],
  });
};

const findMany = async ({
  filter,
  skip,
  limit,
  sort,
}) => {
  const jobs = await Job.find(filter)
    .populate({
      path: 'employer',
      select: 'firstName lastName avatarUrl',
    })
    .populate({
      path: 'employerProfile',
      select:
        'companyName companyDescription industry website logo location verified',
    })
    .sort(sort)
    .skip(skip)
    .limit(limit)
    .lean();

  return jobs.map((job) => {
    if (!job.employer && job.employerId) {
      job.employer = job.employerId;
    }
    if (!job.employerProfile && job.employerProfileId) {
      job.employerProfile = job.employerProfileId;
    }
    if (job.openings === undefined && job.vacancies !== undefined) {
      job.openings = job.vacancies;
    }
    if (job.vacancies === undefined && job.openings !== undefined) {
      job.vacancies = job.openings;
    }
    return job;
  });
};

const findOpenJobs = async ({ limit = 50 } = {}) => {
  return Job.find({
    isBlocked: { $ne: true },
    status: { $in: ['open', 'published'] },
    approvalStatus: { $ne: 'pending' },
    $or: [
      { applicationDeadline: null },
      { applicationDeadline: { $gte: new Date() } },
    ],
    $and: [
      {
        $or: [
          { autoCloseAt: null },
          { autoCloseAt: { $gt: new Date() } },
        ],
      },
    ],
  })
    .populate({
      path: 'employerProfile',
      select: 'companyName companyDescription industry location',
    })
    .sort({ publishedAt: -1, createdAt: -1, _id: -1 })
    .limit(Math.max(1, Math.min(Number(limit) || 50, 500)))
    .lean();
};

const count = async (filter) => {
  return Job.countDocuments(filter);
};

const findByIdForApplication = async (jobId) => {
  return Job.findOne({
    _id: jobId,
    $or: [
      { autoCloseAt: null },
      { autoCloseAt: { $gt: new Date() } },
    ],
  }).select(
    'title employer employerProfile status isBlocked applicationDeadline applicationCount openings',
  );
};

const incrementViewCount = async (jobId) => {
  return Job.findByIdAndUpdate(
    jobId,
    {
      $inc: {
        viewCount: 1,
      },
    },
    {
      new: true,
    },
  );
};

const incrementApplicationCount = async (jobId) => {
  return Job.findByIdAndUpdate(
    jobId,
    {
      $inc: {
        applicationCount: 1,
      },
    },
    {
      new: true,
    },
  );
};

const findAll = async ({
  page = 1,
  limit = 20,
  filter = {},
  skip: customSkip,
} = {}) => {
  const skip = customSkip !== undefined ? customSkip : (page - 1) * limit;

  const [items, total] = await Promise.all([
    Job.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('employer', 'firstName lastName email company')
      .lean(),
    Job.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page,
    limit,
  };
};

export default {
  create,
  findById,
  findByIdForOwner,
  updateByIdForOwner,
  setBlocked,
  createReviewRequest,
  decideReviewRequest,
  decideApproval,
  expireOpenJobs,
  deleteByIdForOwner,
  findMany,
  findOpenJobs,
  count,
  findAll,
  findByIdForApplication,
  incrementViewCount,
  incrementApplicationCount,
};
