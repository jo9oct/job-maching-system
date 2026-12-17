import asyncHandler from '../utils/asyncHandler.js';
import reportService from '../services/report.service.js';
import {
  successResponse,
} from '../utils/response.js';
import getClientIp from '../utils/clientIp.js';

const getReportId = (req) => req.params.id || req.params.reportId;

const createReport = asyncHandler(async (req, res) => {
  const report = await reportService.createReport(
    req.user._id,
    req.body,
  );

  return successResponse(res, {
    statusCode: 201,
    message: 'Report created successfully.',
    data: report,
  });
});

const getReport = asyncHandler(async (req, res) => {
  const isAdmin = Boolean(req.user.isAdmin || req.user.role === 'admin');

  const report = await reportService.getReport(
    getReportId(req),
    req.user._id,
    isAdmin,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Report retrieved successfully.',
    data: report,
  });
});

const listMyReports = asyncHandler(async (req, res) => {
  const result = await reportService.listMyReports(
    req.user._id,
    req.query,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Reports retrieved successfully.',
    data: result.reports,
    meta: result.meta,
  });
});

const listReports = asyncHandler(async (req, res) => {
  const isAdmin = Boolean(req.user.isAdmin || req.user.role === 'admin');

  const result = isAdmin
    ? await reportService.listReports(req.query)
    : await reportService.listMyReports(req.user._id, req.query);

  return successResponse(res, {
    statusCode: 200,
    message: 'Reports retrieved successfully.',
    data: result.reports,
    meta: result.meta,
  });
});

const listReportCases = asyncHandler(async (req, res) => {
  const result = await reportService.listReportCases(req.query);

  return successResponse(res, {
    statusCode: 200,
    message: 'Report cases retrieved successfully.',
    data: result.cases,
    meta: result.meta,
  });
});

const getReportCase = asyncHandler(async (req, res) => {
  const result = await reportService.getReportCase(
    req.params.targetType,
    req.params.targetId,
    req.query,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Report case retrieved successfully.',
    data: result,
  });
});

const moderateReportCase = asyncHandler(async (req, res) => {
  const result = await reportService.moderateReportCase({
    targetType: req.params.targetType,
    targetId: req.params.targetId,
    status: req.body.status,
    action: req.body.action,
    resolution: req.body.resolution,
    adminId: req.user._id,
    ipAddress: getClientIp(req),
    userAgent: req.get('user-agent'),
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Report case moderated successfully.',
    data: result,
  });
});

const updateReport = asyncHandler(async (req, res) => {
  const report = await reportService.updateReport(
    getReportId(req),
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

const startReview = asyncHandler(async (req, res) => {
  const report = await reportService.startReview(
    getReportId(req),
    req.user._id,
    getClientIp(req),
    req.get('user-agent'),
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Report moved to review.',
    data: report,
  });
});

const resolveReport = asyncHandler(async (req, res) => {
  const report = await reportService.resolveReport(
    getReportId(req),
    req.body?.resolution,
    req.user._id,
    getClientIp(req),
    req.get('user-agent'),
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Report resolved successfully.',
    data: report,
  });
});

const rejectReport = asyncHandler(async (req, res) => {
  const report = await reportService.rejectReport(
    getReportId(req),
    req.body?.resolution,
    req.user._id,
    getClientIp(req),
    req.get('user-agent'),
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Report rejected.',
    data: report,
  });
});

const dismissReport = asyncHandler(async (req, res) => {
  const report = await reportService.dismissReport(
    getReportId(req),
    req.body?.resolution,
    req.user._id,
    getClientIp(req),
    req.get('user-agent'),
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Report dismissed.',
    data: report,
  });
});

const deleteReport = asyncHandler(async (req, res) => {
  await reportService.deleteReport(
    getReportId(req),
    req.user._id,
  );

  return successResponse(res, {
    statusCode: 200,
    message: 'Report deleted successfully.',
    data: null,
  });
});

export {
  createReport,
  getReport,
  listMyReports,
  listReports,
  listReportCases,
  getReportCase,
  moderateReportCase,
  updateReport,
  startReview,
  resolveReport,
  rejectReport,
  dismissReport,
  deleteReport,
};

export default {
  createReport,
  getReport,
  listMyReports,
  listReports,
  listReportCases,
  getReportCase,
  moderateReportCase,
  updateReport,
  startReview,
  resolveReport,
  rejectReport,
  dismissReport,
  deleteReport,
};
