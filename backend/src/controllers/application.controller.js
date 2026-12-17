import applicationService from '../services/application.service.js';
import { successResponse } from '../utils/response.js';

export const createApplication = async (req, res) => {
  const application = await applicationService.createApplication(
    req.user._id,
    req.params.jobId,
    req.body,
  );

  return successResponse(res, {
    statusCode: 201,
    message: 'Application submitted successfully.',
    data: { application },
  });
};

export const getApplication = async (req, res) => {
  const application = await applicationService.getApplication(
    req.params.applicationId,
    req.user,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Application retrieved successfully.',
    data: { application },
  });
};

export const getMyApplications = async (req, res) => {
  const result = await applicationService.getMyApplications(
    req.user._id,
    req.query,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Applications retrieved successfully.',
    data: result.applications,
    meta: result.meta,
  });
};

export const getEmployerApplications = async (req, res) => {
  const query = {
    ...req.query,
    ...(req.params.jobId ? { job: req.params.jobId } : {}),
  };

  const result = await applicationService.getEmployerApplications(
    req.user._id,
    query,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Employer applications retrieved successfully.',
    data: result.applications,
    meta: result.meta,
  });
};

export const updateApplicationStatus = async (req, res) => {
  const application = await applicationService.updateApplicationStatus(
    req.user._id,
    req.params.applicationId,
    req.body,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Application status updated successfully.',
    data: { application },
  });
};

export const withdrawApplication = async (req, res) => {
  const application = await applicationService.withdrawApplication(
    req.user._id,
    req.params.applicationId,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Application withdrawn successfully.',
    data: { application },
  });
};
