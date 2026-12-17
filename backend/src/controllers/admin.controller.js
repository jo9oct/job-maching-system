import asyncHandler from '../utils/asyncHandler.js';
import adminService from '../services/admin.service.js';
import {
  successResponse,
} from '../utils/response.js';
import getClientIp from '../utils/clientIp.js';

const getParamId = (req) =>
  req.params.id ||
  req.params.userId ||
  req.params.jobId ||
  req.params.reportId ||
  req.params.advertisementId;

const getDashboard = asyncHandler(async (req, res) => {
  const dashboard = await adminService.getDashboard();

  return successResponse(res, {
    statusCode: 200,
    message: 'Admin dashboard retrieved successfully.',
    data: dashboard,
  });
});

const listUsers = asyncHandler(async (req, res) => {
  const result = await adminService.listUsers(req.query);

  return successResponse(res, {
    statusCode: 200,
    message: 'Users retrieved successfully.',
    data: result.users,
    meta: result.meta,
  });
});

const getUser = asyncHandler(async (req, res) => {
  const user = await adminService.getUser(getParamId(req));

  return successResponse(res, {
    statusCode: 200,
    message: 'User retrieved successfully.',
    data: user,
  });
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await adminService.updateUserStatus(
    getParamId(req),
    req.body.status,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'User status updated successfully.',
    data: user,
  });
});

const updateUserRole = asyncHandler(async (req, res) => {
  const user = await adminService.updateUserRole(
    getParamId(req),
    req.body.role,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'User role updated successfully.',
    data: user,
  });
});

const listJobs = asyncHandler(async (req, res) => {
  const result = await adminService.listJobs(req.query);

  return successResponse(res, {
    statusCode: 200,
    message: 'Jobs retrieved successfully.',
    data: result.jobs,
    meta: result.meta,
  });
});

const listMediaPosts = asyncHandler(async (req, res) => {
  const result = await adminService.listMediaPosts(req.query);

  return successResponse(res, {
    statusCode: 200,
    message: 'Media posts retrieved successfully.',
    data: result.posts,
    meta: result.meta,
  });
});

const setMediaPostRemoved = asyncHandler(async (req, res) => {
  const post = await adminService.setMediaPostRemoved(
    getParamId(req),
    req.body.removed,
    req.body.reason,
    req.user._id,
    getClientIp(req),
    req.get('user-agent'),
  );

  return successResponse(res, {
    statusCode: 200,
    message: req.body.removed ? 'Media post removed successfully.' : 'Media post restored successfully.',
    data: post,
  });
});

const setMediaPostBlocked = asyncHandler(async (req, res) => {
  const post = await adminService.setMediaPostBlocked(
    getParamId(req),
    req.body.blocked,
    req.body.reason,
    req.user._id,
    getClientIp(req),
    req.get('user-agent'),
  );

  return successResponse(res, {
    statusCode: 200,
    message: req.body.blocked ? 'Media post blocked successfully.' : 'Media post unblocked successfully.',
    data: post,
  });
});

const decideMediaPostReview = asyncHandler(async (req, res) => {
  const post = await adminService.decideMediaPostReview(
    getParamId(req),
    req.body.decision,
    req.body.decisionReason,
    req.user._id,
    getClientIp(req),
    req.get('user-agent'),
  );

  return successResponse(res, {
    statusCode: 200,
    message: req.body.decision === 'approve'
      ? 'Post review approved and post unblocked.'
      : 'Post review rejected; post remains blocked.',
    data: post,
  });
});

const getJob = asyncHandler(async (req, res) => {
  const job = await adminService.getJob(getParamId(req));

  return successResponse(res, {
    statusCode: 200,
    message: 'Job retrieved successfully.',
    data: job,
  });
});

const updateJobStatus = asyncHandler(async (req, res) => {
  const job = await adminService.updateJobStatus(
    getParamId(req),
    req.body.status,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Job status updated successfully.',
    data: job,
  });
});

const setJobBlocked = asyncHandler(async (req, res) => {
  const job = await adminService.setJobBlocked(
    getParamId(req),
    req.body.blocked,
    req.body.reason,
    req.user._id,
  );

  return successResponse(res, {
    statusCode: 200,
    message: req.body.blocked ? 'Job blocked successfully.' : 'Job unblocked successfully.',
    data: job,
  });
});

const decideJobReview = asyncHandler(async (req, res) => {
  const job = await adminService.decideJobReview(
    getParamId(req),
    req.body.decision,
    req.body.decisionReason,
    req.user._id,
  );

  return successResponse(res, {
    statusCode: 200,
    message: req.body.decision === 'approve'
      ? 'Job review approved and listing unblocked.'
      : 'Job review rejected; listing remains blocked.',
    data: job,
  });
});

const decideJobApproval = asyncHandler(async (req, res) => {
  const job = await adminService.decideJobApproval(
    getParamId(req),
    req.body.decision,
    req.body.decisionReason,
    req.user._id,
  );

  return successResponse(res, {
    statusCode: 200,
    message: req.body.decision === 'approve'
      ? 'Job approved and published.'
      : 'Job approval rejected.',
    data: job,
  });
});

const listReports = asyncHandler(async (req, res) => {
  const result = await adminService.listReports(req.query);

  return successResponse(res, {
    statusCode: 200,
    message: 'Reports retrieved successfully.',
    data: result.reports,
    meta: result.meta,
  });
});

const getReport = asyncHandler(async (req, res) => {
  const report = await adminService.getReport(getParamId(req));

  return successResponse(res, {
    statusCode: 200,
    message: 'Report retrieved successfully.',
    data: report,
  });
});

const updateReport = asyncHandler(async (req, res) => {
  const report = await adminService.updateReport(
    getParamId(req),
    req.body,
    req.user._id,
    getClientIp(req),
    req.get('user-agent'),
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Report updated successfully.',
    data: report,
  });
});

const activateAdvertisement = asyncHandler(async (req, res) => {
  const advertisement = await adminService.activateAdvertisement(
    getParamId(req),
    req.user._id,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Advertisement activated successfully.',
    data: advertisement,
  });
});

const rejectAdvertisement = asyncHandler(async (req, res) => {
  const advertisement = await adminService.rejectAdvertisement(
    getParamId(req),
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Advertisement rejected successfully.',
    data: advertisement,
  });
});

const listAuditLogs = asyncHandler(async (req, res) => {
  const result = await adminService.listAuditLogs(req.query);

  return successResponse(res, {
    statusCode: 200,
    message: 'Audit logs retrieved successfully.',
    data: result.auditLogs,
    meta: result.meta,
  });
});

const createSystemSetting = asyncHandler(async (req, res) => {
  const setting = await adminService.createSystemSetting(req.body);

  return successResponse(res, {
    statusCode: 201,
    message: 'System setting created successfully.',
    data: setting,
  });
});

const listSystemSettings = asyncHandler(async (req, res) => {
  const result = await adminService.listSystemSettings(req.query);

  return successResponse(res, {
    statusCode: 200,
    message: 'System settings retrieved successfully.',
    data: result.settings,
    meta: result.meta,
  });
});

const getSystemSetting = asyncHandler(async (req, res) => {
  const setting = await adminService.getSystemSetting(req.params.key);

  return successResponse(res, {
    statusCode: 200,
    message: 'System setting retrieved successfully.',
    data: setting,
  });
});

const updateSystemSetting = asyncHandler(async (req, res) => {
  const setting = await adminService.updateSystemSetting(
    req.params.key,
    req.body,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'System setting updated successfully.',
    data: setting,
  });
});

const upsertSystemSetting = asyncHandler(async (req, res) => {
  const setting = await adminService.upsertSystemSetting(
    req.params.key,
    req.body,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'System setting saved successfully.',
    data: setting,
  });
});

const deleteSystemSetting = asyncHandler(async (req, res) => {
  const result = await adminService.deleteSystemSetting(req.params.key);

  return successResponse(res, {
    statusCode: 200,
    message: 'System setting deleted successfully.',
    data: result,
  });
});

const listAdvertisements = asyncHandler(async (req, res) => {
  const result = await adminService.listAdvertisements(req.query);

  return successResponse(res, {
    statusCode: 200,
    message: 'Advertisements retrieved successfully.',
    data: result.advertisements,
    meta: result.meta,
  });
});

const rescheduleAdvertisement = asyncHandler(async (req, res) => {
  const advertisement = await adminService.rescheduleAdvertisement(
    getParamId(req),
    req.body.startDate,
  );
  return successResponse(res, {
    statusCode: 200,
    message: 'Advertisement schedule updated successfully.',
    data: advertisement,
  });
});

const listAdvertisementSchedule = asyncHandler(async (req, res) => {
  const result = await adminService.listAdvertisementSchedule(req.query);
  return successResponse(res, {
    statusCode: 200,
    message: 'Advertisement schedule retrieved successfully.',
    data: result.advertisements,
    meta: { placements: result.placements },
  });
});

export {
  getDashboard,
  listUsers,
  getUser,
  updateUserStatus,
  updateUserRole,
  listJobs,
  listMediaPosts,
  setMediaPostRemoved,
  setMediaPostBlocked,
  decideMediaPostReview,
  getJob,
  updateJobStatus,
  setJobBlocked,
  decideJobReview,
  decideJobApproval,
  listReports,
  getReport,
  updateReport,
  activateAdvertisement,
  rejectAdvertisement,
  listAuditLogs,
  createSystemSetting,
  listSystemSettings,
  getSystemSetting,
  updateSystemSetting,
  upsertSystemSetting,
  deleteSystemSetting,
  listAdvertisements,
  rescheduleAdvertisement,
  listAdvertisementSchedule,
};

export default {
  getDashboard,
  listUsers,
  getUser,
  updateUserStatus,
  updateUserRole,
  listJobs,
  listMediaPosts,
  setMediaPostRemoved,
  setMediaPostBlocked,
  decideMediaPostReview,
  getJob,
  updateJobStatus,
  setJobBlocked,
  decideJobReview,
  listReports,
  getReport,
  updateReport,
  activateAdvertisement,
  rejectAdvertisement,
  listAuditLogs,
  createSystemSetting,
  listSystemSettings,
  getSystemSetting,
  updateSystemSetting,
  upsertSystemSetting,
  deleteSystemSetting,
  listAdvertisements,
};
