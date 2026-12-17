import jobRepository from '../repositories/job.repository.js';
import employerProfileRepository from '../repositories/employerProfile.repository.js';
import { getPagination, buildPaginationMeta } from '../utils/pagination.js';
import { emitJobPublished } from '../events/job.events.js';
import platformSettingsService from './platformSettings.service.js';
import featureAccessService from './featureAccess.service.js';

const getAutoCloseAt = async (publishedAt) => {
  const days = await platformSettingsService.getAutoCloseJobsAfterDays();
  if (!days) return null;
  return new Date(publishedAt.getTime() + days * 24 * 60 * 60 * 1000);
};

const ensureJobPostingCapacity = async (employerId, excludeJobId = null) => {
  const access = await featureAccessService.getAccess(employerId);
  const maximum = Number(access.limits.jobPosts);
  const filter = {
    $or: [{ employer: employerId }, { employerId }],
    status: { $in: ['open', 'published'] },
    isBlocked: { $ne: true },
  };
  if (excludeJobId) filter._id = { $ne: excludeJobId };
  const activeJobs = await jobRepository.count(filter);
  if (!Number.isInteger(maximum) || activeJobs >= maximum) {
    const error = new Error('You have reached your active job-posting limit. Upgrade your plan to post more jobs.');
    error.statusCode = 403;
    error.code = 'SUBSCRIPTION_LIMIT_REACHED';
    throw error;
  }
};

const createJob = async (employerId, jobData) => {
  const employerProfile =
    await employerProfileRepository.findByUserId(
      employerId,
    );

  if (!employerProfile) {
    const error = new Error(
      'Create an employer profile before posting a job.',
    );

    error.statusCode = 400;
    error.code = 'EMPLOYER_PROFILE_REQUIRED';

    throw error;
  }

  const requestedStatus = jobData.status || 'draft';
  const requestedPublication = ['open', 'published'].includes(requestedStatus);
  if (requestedPublication) await ensureJobPostingCapacity(employerId);
  const approvalRequired = requestedPublication
    ? await platformSettingsService.getJobApprovalRequired()
    : false;
  const publishedAt = requestedPublication && !approvalRequired ? new Date() : null;
  const actualStatus = approvalRequired ? 'draft' : requestedStatus;
  const job = await jobRepository.create({
    ...jobData,
    status: actualStatus,
    approvalStatus: approvalRequired ? 'pending' : 'not_required',
    approvalRequestedAt: approvalRequired ? new Date() : null,
    publishedAt,
    autoCloseAt: publishedAt ? await getAutoCloseAt(publishedAt) : null,
    employerId,
    employer: employerId,
    employerProfileId: employerProfile._id,
    employerProfile: employerProfile._id,
    normalizedTitle: jobData.title ? jobData.title.toLowerCase().trim() : undefined,
    vacancies: jobData.vacancies || jobData.openings || 1,
    openings: jobData.openings || jobData.vacancies || 1,
  });

  const publishedJob = (await jobRepository.findById(job._id)) || job;
  if (['open', 'published'].includes(publishedJob.status)) {
    emitJobPublished(publishedJob);
  }
  return publishedJob;
};

const getJobById = async (jobId) => {
  const job = await jobRepository.findById(jobId);

  if (!job) {
    const error = new Error('Job not found.');

    error.statusCode = 404;
    error.code = 'JOB_NOT_FOUND';

    throw error;
  }

  if (job.isBlocked) {
    const error = new Error('Job not found.');
    error.statusCode = 404;
    error.code = 'JOB_NOT_FOUND';
    throw error;
  }

  if (
    job.approvalStatus === 'pending' ||
    (job.autoCloseAt && new Date(job.autoCloseAt) <= new Date())
  ) {
    const error = new Error('Job not found.');
    error.statusCode = 404;
    error.code = 'JOB_NOT_FOUND';
    throw error;
  }

  if (job.status === 'open' || job.status === 'published') {
    await jobRepository.incrementViewCount(jobId);
  }

  return job;
};

const searchJobs = async (query) => {
  const {
    keyword,
    location,
    employmentType,
    workMode,
    experienceLevel,
    skills,
    employer,
    status = 'open',
    page,
    limit,
    sortBy,
    sortOrder,
  } = query;

  const filter = {
    isBlocked: { $ne: true },
  };
  const andConditions = [];

  if (status) {
    filter.status = status === 'open' ? { $in: ['open', 'published'] } : status;
  }
  if (status === 'open') {
    filter.approvalStatus = { $ne: 'pending' };
    andConditions.push({
      $or: [
        { autoCloseAt: null },
        { autoCloseAt: { $gt: new Date() } },
      ],
    });
  }

  if (employer) {
    andConditions.push({
      $or: [{ employer }, { employerId: employer }],
    });
  }

  if (employmentType) {
    filter.employmentType = employmentType;
  }

  if (workMode) {
    filter.workMode = workMode;
  }

  if (experienceLevel) {
    filter.experienceLevel = experienceLevel;
  }

  if (location) {
    andConditions.push({
      $or: [
        {
          'location.country': {
            $regex: location,
            $options: 'i',
          },
        },
        {
          'location.city': {
            $regex: location,
            $options: 'i',
          },
        },
        {
          'location.address': {
            $regex: location,
            $options: 'i',
          },
        },
      ],
    });
  }

  if (skills) {
    const requestedSkills = skills
      .split(',')
      .map((skill) => skill.trim())
      .filter(Boolean);

    if (requestedSkills.length > 0) {
      filter.skills = {
        $in: requestedSkills,
      };
    }
  }

  if (keyword) {
    andConditions.push({
      $or: [
        {
          title: {
            $regex: keyword,
            $options: 'i',
          },
        },
        {
          description: {
            $regex: keyword,
            $options: 'i',
          },
        },
        {
          skills: {
            $regex: keyword,
            $options: 'i',
          },
        },
      ],
    });
  }

  if (andConditions.length > 0) {
    filter.$and = andConditions;
  }

  const pagination = getPagination(
    page,
    limit,
    100,
  );

  const sort = {
    [sortBy]: sortOrder === 'asc' ? 1 : -1,
  };

  const [jobs, total] = await Promise.all([
    jobRepository.findMany({
      filter,
      skip: pagination.skip,
      limit: pagination.limit,
      sort,
    }),
    jobRepository.count(filter),
  ]);

  return {
    jobs,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total,
    }),
  };
};

const listMyJobs = async (employerId, query = {}) => {
  const pagination = getPagination(query.page, query.limit, 100);
  const filter = {
    $or: [{ employer: employerId }, { employerId }],
  };
  if (query.status) filter.status = query.status;

  const [jobs, total] = await Promise.all([
    jobRepository.findMany({
      filter,
      skip: pagination.skip,
      limit: pagination.limit,
      sort: { createdAt: -1 },
    }),
    jobRepository.count(filter),
  ]);

  return {
    jobs,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total,
    }),
  };
};

const createReviewRequest = async (employerId, jobId, reason) => {
  const existingJob = await jobRepository.findByIdForOwner(jobId, employerId);

  if (!existingJob) {
    const error = new Error('Job not found or you are not the owner of this job.');
    error.statusCode = 404;
    error.code = 'JOB_NOT_FOUND';
    throw error;
  }

  if (!existingJob.isBlocked) {
    const error = new Error('Only blocked jobs can be submitted for review.');
    error.statusCode = 409;
    error.code = 'JOB_NOT_BLOCKED';
    throw error;
  }

  if (existingJob.reviewRequest?.status === 'pending') {
    const error = new Error('A review request is already pending for this job.');
    error.statusCode = 409;
    error.code = 'JOB_REVIEW_PENDING';
    throw error;
  }

  const job = await jobRepository.createReviewRequest(jobId, employerId, reason);
  if (!job) {
    const error = new Error('A review request is already pending for this job.');
    error.statusCode = 409;
    error.code = 'JOB_REVIEW_PENDING';
    throw error;
  }

  return job;
};

const updateJob = async (
  employerId,
  jobId,
  updateData,
) => {
  const existingJob =
    await jobRepository.findByIdForOwner(
      jobId,
      employerId,
    );

  if (!existingJob) {
    const error = new Error(
      'Job not found or you are not the owner of this job.',
    );

    error.statusCode = 404;
    error.code = 'JOB_NOT_FOUND';
    throw error;
  }

  if (
    existingJob.status === 'archived' &&
    updateData.status &&
    updateData.status !== 'archived'
  ) {
    const error = new Error(
      'Archived jobs cannot be reopened.',
    );

    error.statusCode = 400;
    error.code = 'ARCHIVED_JOB';
    throw error;
  }

  const payload = { ...updateData };

  if (payload.title) {
    payload.normalizedTitle = payload.title.toLowerCase().trim();
  }

  if (payload.openings !== undefined && payload.vacancies === undefined) {
    payload.vacancies = payload.openings;
  }

  if (payload.vacancies !== undefined && payload.openings === undefined) {
    payload.openings = payload.vacancies;
  }

  const requestsPublication =
    ['open', 'published'].includes(payload.status) &&
    !['open', 'published'].includes(existingJob.status);

  if (requestsPublication) {
    await ensureJobPostingCapacity(employerId, existingJob._id);
    const approvalRequired =
      await platformSettingsService.getJobApprovalRequired();
    if (approvalRequired) {
      payload.status = 'draft';
      payload.approvalStatus = 'pending';
      payload.approvalRequestedAt = new Date();
      payload.approvalDecidedAt = null;
      payload.approvalDecisionReason = '';
      payload.publishedAt = null;
      payload.autoCloseAt = null;
    } else {
      const publishedAt = new Date();
      payload.approvalStatus = 'not_required';
      payload.publishedAt = publishedAt;
      payload.autoCloseAt = await getAutoCloseAt(publishedAt);
    }
  }

  if (
    payload.status === 'closed' ||
    payload.status === 'archived' ||
    payload.status === 'filled'
  ) {
    payload.closedAt = new Date();
  }

  const job = await jobRepository.updateByIdForOwner(
    jobId,
    employerId,
    payload,
  );

  if (
    !['open', 'published'].includes(existingJob.status) &&
    ['open', 'published'].includes(job?.status)
  ) {
    emitJobPublished(job);
  }

  return job;
};

const deleteJob = async (
  employerId,
  jobId,
) => {
  const existingJob =
    await jobRepository.findByIdForOwner(
      jobId,
      employerId,
    );

  if (!existingJob) {
    const error = new Error(
      'Job not found or you are not the owner of this job.',
    );

    error.statusCode = 404;
    error.code = 'JOB_NOT_FOUND';
    throw error;
  }

  if (existingJob.applicationCount > 0) {
    const error = new Error(
      'A job with applications cannot be permanently deleted.',
    );

    error.statusCode = 409;
    error.code = 'JOB_HAS_APPLICATIONS';
    throw error;
  }

  await jobRepository.deleteByIdForOwner(
    jobId,
    employerId,
  );

  return {
    message: 'Job deleted successfully.',
  };
};

const changeJobStatus = async (
  employerId,
  jobId,
  status,
) => {
  const allowedTransitions = {
    draft: ['open', 'archived'],
    open: ['closed', 'filled', 'archived'],
    closed: ['open', 'archived'],
    filled: ['archived'],
    archived: [],
  };

  const job =
    await jobRepository.findByIdForOwner(
      jobId,
      employerId,
    );

  if (!job) {
    const error = new Error(
      'Job not found or you are not the owner of this job.',
    );

    error.statusCode = 404;
    error.code = 'JOB_NOT_FOUND';
    throw error;
  }

  if (
    job.status === status
  ) {
    return job;
  }

  if (
    !allowedTransitions[job.status]?.includes(status)
  ) {
    const error = new Error(
      `Cannot change job status from ${job.status} to ${status}.`,
    );

    error.statusCode = 400;
    error.code = 'INVALID_JOB_STATUS_TRANSITION';

    throw error;
  }

  const updatePayload = { status };

  if (status === 'open') {
    await ensureJobPostingCapacity(employerId, job._id);
    const approvalRequired =
      await platformSettingsService.getJobApprovalRequired();
    if (approvalRequired) {
      updatePayload.status = 'draft';
      updatePayload.approvalStatus = 'pending';
      updatePayload.approvalRequestedAt = new Date();
      updatePayload.approvalDecidedAt = null;
      updatePayload.approvalDecisionReason = '';
      updatePayload.publishedAt = null;
      updatePayload.autoCloseAt = null;
    } else {
      const publishedAt = new Date();
      updatePayload.approvalStatus = 'not_required';
      updatePayload.publishedAt = publishedAt;
      updatePayload.autoCloseAt = await getAutoCloseAt(publishedAt);
    }
  }

  if (
    status === 'closed' ||
    status === 'archived' ||
    status === 'filled'
  ) {
    updatePayload.closedAt = new Date();
  }

  const updatedJob = await jobRepository.updateByIdForOwner(
    jobId,
    employerId,
    updatePayload,
  );
  if (updatedJob && ['open', 'published'].includes(updatedJob.status)) {
    emitJobPublished(updatedJob);
  }
  return updatedJob;
};

const decideJobApproval = async (
  jobId,
  decision,
  decisionReason,
  adminId,
) => {
  const existingJob = await jobRepository.findById(jobId);
  if (!existingJob || existingJob.approvalStatus !== 'pending') {
    const error = new Error('There is no pending publication approval for this job.');
    error.statusCode = 409;
    error.code = 'JOB_APPROVAL_NOT_PENDING';
    throw error;
  }

  const approved = decision === 'approve';
  if (approved) {
    const employer = existingJob.employerId || existingJob.employer;
    await ensureJobPostingCapacity(
      employer?._id || employer,
      existingJob._id,
    );
  }
  const publishedAt = approved ? new Date() : null;
  const job = await jobRepository.decideApproval(jobId, {
    status: approved ? 'open' : 'draft',
    approvalStatus: approved ? 'approved' : 'rejected',
    approvalDecisionReason: decisionReason?.trim() || '',
    publishedAt,
    autoCloseAt: publishedAt ? await getAutoCloseAt(publishedAt) : null,
  }, adminId);

  if (!job) {
    const error = new Error('Job approval status changed. Refresh and try again.');
    error.statusCode = 409;
    error.code = 'JOB_APPROVAL_CHANGED';
    throw error;
  }

  if (approved) emitJobPublished(job);
  return job;
};

const closeExpiredJobs = () => jobRepository.expireOpenJobs(new Date());

export default {
  createJob,
  getJobById,
  searchJobs,
  listMyJobs,
  createReviewRequest,
  updateJob,
  deleteJob,
  changeJobStatus,
  decideJobApproval,
  closeExpiredJobs,
};
