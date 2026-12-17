import applicationRepository from '../repositories/application.repository.js';
import jobRepository from '../repositories/job.repository.js';
import mediaService from './media.service.js';
import {
  getPagination,
  buildPaginationMeta,
} from '../utils/pagination.js';

const createApplication = async (
  applicantId,
  jobId,
  applicationData,
) => {
  const job =
    await jobRepository.findByIdForApplication(jobId);

  if (!job) {
    const error = new Error('Job not found.');

    error.statusCode = 404;
    error.code = 'JOB_NOT_FOUND';

    throw error;
  }

  if (job.isBlocked) {
    const error = new Error(
      'This job listing has been blocked and is not accepting applications.',
    );

    error.statusCode = 403;
    error.code = 'JOB_BLOCKED';

    throw error;
  }

  if (job.status !== 'open') {
    const error = new Error(
      'Applications are not currently open for this job.',
    );

    error.statusCode = 400;
    error.code = 'JOB_NOT_OPEN';

    throw error;
  }

  if (
    job.applicationDeadline &&
    new Date(job.applicationDeadline) <= new Date()
  ) {
    const error = new Error(
      'The application deadline has passed.',
    );

    error.statusCode = 400;
    error.code = 'APPLICATION_DEADLINE_PASSED';

    throw error;
  }

  if (job.autoCloseAt && new Date(job.autoCloseAt) <= new Date()) {
    const error = new Error('This job is no longer accepting applications.');
    error.statusCode = 400;
    error.code = 'JOB_EXPIRED';
    throw error;
  }

  const jobEmployerId = (job.employer?._id || job.employer || job.employerId)?.toString();

  if (jobEmployerId && jobEmployerId === applicantId.toString()) {
    const error = new Error(
      'You cannot apply to your own job.',
    );

    error.statusCode = 400;
    error.code = 'SELF_APPLICATION_NOT_ALLOWED';

    throw error;
  }

  const limitOpenings = job.openings || job.vacancies;
  if (
    limitOpenings &&
    job.applicationCount >= limitOpenings
  ) {
    const error = new Error(
      'This job has reached its application limit.',
    );

    error.statusCode = 409;
    error.code = 'JOB_APPLICATION_LIMIT_REACHED';

    throw error;
  }

  const existingApplication =
    await applicationRepository.findByJobAndApplicant(
      jobId,
      applicantId,
    );

  if (existingApplication) {
    const error = new Error(
      'You have already applied to this job.',
    );

    error.statusCode = 409;
    error.code = 'DUPLICATE_APPLICATION';

    throw error;
  }

  const employerId = job.employer?._id || job.employer || job.employerId;
  const applicationPayload = { ...applicationData };
  if (applicationData.resumeUrl) {
    const resumeMedia = await mediaService.getResumeDataForUser({
      userId: applicantId,
      url: applicationData.resumeUrl,
    });
    applicationPayload.resume = resumeMedia
      ? {
        fileName: resumeMedia.originalName,
        originalName: resumeMedia.originalName,
        mimeType: resumeMedia.mimeType,
        size: resumeMedia.bytes,
        text: resumeMedia.extractedText || '',
        extractedText: resumeMedia.extractedText || '',
      }
      : { text: '', extractedText: '' };
  } else {
    delete applicationPayload.resume;
  }

  const application =
    await applicationRepository.create({
      ...applicationPayload,
      job: jobId,
      jobId,
      applicant: applicantId,
      applicantId,
      employer: employerId,
      employerId,
      status: 'submitted',
      appliedAt: new Date(),
    });

  await jobRepository.incrementApplicationCount(
    jobId,
  );

  return application;
};

const getApplication = async (
  applicationId,
  user,
) => {
  const application =
    await applicationRepository.findById(
      applicationId,
    );

  if (!application) {
    const error = new Error('Application not found.');

    error.statusCode = 404;
    error.code = 'APPLICATION_NOT_FOUND';

    throw error;
  }

  const applicantId =
    application.applicant?._id?.toString() ||
    application.applicant?.toString() ||
    application.applicantId?.toString();

  const employerId =
    application.employer?._id?.toString() ||
    application.employer?.toString() ||
    application.employerId?.toString() ||
    application.job?.employer?._id?.toString() ||
    application.job?.employer?.toString() ||
    application.job?.employerId?.toString();

  const userId = user._id.toString();

  const isApplicant = applicantId === userId;
  const isEmployer = employerId === userId;
  const isAdmin = user.role === 'admin';

  if (!isApplicant && !isEmployer && !isAdmin) {
    const error = new Error(
      'You are not authorized to view this application.',
    );

    error.statusCode = 403;
    error.code = 'APPLICATION_ACCESS_DENIED';

    throw error;
  }

  return application;
};

const getMyApplications = async (
  applicantId,
  query,
) => {
  const {
    status,
    job,
    page,
    limit,
    sortOrder,
  } = query;

  const filter = {};

  if (status) {
    filter.status = status;
  }

  if (job) {
    filter.$or = [{ job }, { jobId: job }];
  }

  const pagination = getPagination(
    page,
    limit,
    100,
  );

  const sort = {
    appliedAt: sortOrder === 'asc' ? 1 : -1,
  };

  const [applications, total] =
    await Promise.all([
      applicationRepository.findByApplicant({
        applicantId,
        filter,
        skip: pagination.skip,
        limit: pagination.limit,
        sort,
      }),
      applicationRepository.countByApplicant(
        applicantId,
        filter,
      ),
    ]);

  return {
    applications,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total,
    }),
  };
};

const getEmployerApplications = async (
  employerId,
  query,
) => {
  const {
    status,
    job,
    page,
    limit,
    sortOrder,
  } = query;

  const filter = {};

  if (status) {
    filter.status = status;
  }

  if (job) {
    filter.$or = [{ job }, { jobId: job }];
  }

  const pagination = getPagination(
    page,
    limit,
    100,
  );

  const sort = {
    appliedAt: sortOrder === 'asc' ? 1 : -1,
  };

  const [applications, total] =
    await Promise.all([
      applicationRepository.findEmployerApplications({
        employerId,
        filter,
        skip: pagination.skip,
        limit: pagination.limit,
        sort,
      }),
      applicationRepository.countEmployerApplications(
        employerId,
        filter,
      ),
    ]);

  return {
    applications,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total,
    }),
  };
};

const updateApplicationStatus = async (
  employerId,
  applicationId,
  updateData,
) => {
  const application =
    await applicationRepository.findByIdForEmployer(
      applicationId,
      employerId,
    );

  if (!application) {
    const error = new Error(
      'Application not found or you are not authorized to manage it.',
    );

    error.statusCode = 404;
    error.code = 'APPLICATION_NOT_FOUND';

    throw error;
  }

  if (application.status === 'withdrawn') {
    const error = new Error(
      'A withdrawn application cannot be updated.',
    );

    error.statusCode = 400;
    error.code = 'WITHDRAWN_APPLICATION';

    throw error;
  }

  const allowedTransitions = {
    submitted: [
      'reviewing',
      'shortlisted',
      'rejected',
    ],
    reviewing: [
      'shortlisted',
      'interview',
      'rejected',
    ],
    shortlisted: [
      'interview',
      'accepted',
      'rejected',
    ],
    interview: [
      'accepted',
      'rejected',
    ],
    rejected: [],
    accepted: [],
    withdrawn: [],
  };

  const nextStatus = updateData.status;

  if (
    application.status !== nextStatus &&
    !allowedTransitions[
      application.status
    ]?.includes(nextStatus)
  ) {
    const error = new Error(
      `Cannot change application status from ${application.status} to ${nextStatus}.`,
    );

    error.statusCode = 400;
    error.code = 'INVALID_APPLICATION_STATUS_TRANSITION';

    throw error;
  }

  const update = {
    status: nextStatus,
    reviewedAt: new Date(),
  };

  if (
    Object.prototype.hasOwnProperty.call(
      updateData,
      'employerNotes',
    )
  ) {
    update.employerNotes = updateData.employerNotes;
    update.notes = updateData.employerNotes;
  }

  if (
    Object.prototype.hasOwnProperty.call(
      updateData,
      'interviewAt',
    )
  ) {
    update.interviewAt = updateData.interviewAt;
  }

  return applicationRepository.updateById(
    applicationId,
    update,
  );
};

const withdrawApplication = async (
  applicantId,
  applicationId,
) => {
  const application =
    await applicationRepository.findByIdForApplicant(
      applicationId,
      applicantId,
    );

  if (!application) {
    const error = new Error('Application not found.');

    error.statusCode = 404;
    error.code = 'APPLICATION_NOT_FOUND';

    throw error;
  }

  if (
    ['rejected', 'accepted', 'withdrawn'].includes(
      application.status,
    )
  ) {
    const error = new Error(
      `An application with status "${application.status}" cannot be withdrawn.`,
    );

    error.statusCode = 400;
    error.code = 'APPLICATION_CANNOT_BE_WITHDRAWN';

    throw error;
  }

  const updatedApplication =
    await applicationRepository.updateById(
      applicationId,
      {
        status: 'withdrawn',
      },
    );

  return updatedApplication;
};

export default {
  createApplication,
  getApplication,
  getMyApplications,
  getEmployerApplications,
  updateApplicationStatus,
  withdrawApplication,
};
