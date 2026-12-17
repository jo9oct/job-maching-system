import jobService from '../services/job.service.js';
import { successResponse } from '../utils/response.js';

export const createJob = async (req, res) => {
  const job = await jobService.createJob(
    req.user._id,
    req.body,
  );

  return successResponse(res, {
    statusCode: 201,
    message: 'Job created successfully.',
    data: {
      job,
    },
  });
};

export const getJob = async (req, res) => {
  const job = await jobService.getJobById(
    req.params.jobId,
  );
  const publicJob = typeof job.toObject === 'function'
    ? job.toObject()
    : { ...job };
  if (publicJob.employer && typeof publicJob.employer === 'object') {
    delete publicJob.employer.email;
  }

  return successResponse(res, {
    statusCode: 200,
    message: 'Job retrieved successfully.',
    data: {
      job: publicJob,
    },
  });
};

export const searchJobs = async (req, res) => {
  const result = await jobService.searchJobs(
    req.query,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Jobs retrieved successfully.',
    data: result.jobs,
    meta: result.meta,
  });
};

export const listMyJobs = async (req, res) => {
  const result = await jobService.listMyJobs(req.user._id, req.query);

  return successResponse(res, {
    statusCode: 200,
    message: 'Employer jobs retrieved successfully.',
    data: result.jobs,
    meta: result.meta,
  });
};

export const createReviewRequest = async (req, res) => {
  const job = await jobService.createReviewRequest(
    req.user._id,
    req.params.jobId,
    req.body.reason,
  );

  return successResponse(res, {
    statusCode: 201,
    message: 'Job review request submitted successfully.',
    data: { job },
  });
};

export const updateJob = async (req, res) => {
  const job = await jobService.updateJob(
    req.user._id,
    req.params.jobId,
    req.body,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Job updated successfully.',
    data: {
      job,
    },
  });
};

export const deleteJob = async (req, res) => {
  const result = await jobService.deleteJob(
    req.user._id,
    req.params.jobId,
  );

  return successResponse(res, {
    statusCode: 200,
    message: result.message,
  });
};

export const changeJobStatus = async (req, res) => {
  const job = await jobService.changeJobStatus(
    req.user._id,
    req.params.jobId,
    req.body.status,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Job status updated successfully.',
    data: {
      job,
    },
  });
};