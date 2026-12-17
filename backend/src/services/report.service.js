import reportRepository from '../repositories/report.repository.js';
import jobRepository from '../repositories/job.repository.js';
import postRepository from '../repositories/post.repository.js';
import userRepository from '../repositories/user.repository.js';
import notificationService from './notification.service.js';
import auditLogService from './auditLog.service.js';
import logger from '../utils/logger.js';
import {
  getPagination,
  buildPaginationMeta,
} from '../utils/pagination.js';

const REPORT_STATUSES = Object.freeze([
  'pending',
  'investigating',
  'reviewing',
  'resolved',
  'rejected',
  'dismissed',
]);

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.isOperational = true;
  return error;
};

const getEntityId = (entity) => {
  if (!entity) return null;
  if (typeof entity === 'string') return entity;
  if (entity._id) return entity._id.toString();
  if (typeof entity.toString === 'function') return entity.toString();
  return null;
};

const getCasePriority = (reportCount) => {
  if (reportCount >= 10) return 'critical';
  if (reportCount >= 5) return 'high';
  if (reportCount >= 3) return 'normal';
  return 'low';
};

const notifyAdminsAboutUrgentReport = async (report) => {
  try {
    const admins = await userRepository.findAll({
      filter: {
        role: { $in: ['admin', 'superAdmin'] },
        status: 'active',
      },
      limit: 100,
    });
    const recipients = admins.items || [];
    if (recipients.length === 0) {
      logger.warn('Urgent safety report received but no active admins were found', {
        reportId: report._id.toString(),
      });
      return;
    }

    const results = await Promise.allSettled(recipients.map((admin) =>
      notificationService.createNotification({
        recipientId: admin._id,
        senderId: report.reporterId,
        type: 'system',
        title: 'Urgent safety report',
        message: `A serious threat was reported for ${report.targetType} content. Review it immediately.`,
        resourceType: 'report',
        resourceId: report._id,
        data: {
          reportId: report._id.toString(),
          targetType: report.targetType,
          targetId: report.targetId.toString(),
          urgentSafety: true,
        },
      }),
    ));
    const failedCount = results.filter((result) => result.status === 'rejected').length;
    if (failedCount > 0) {
      logger.error('Failed to notify admins about an urgent safety report', {
        reportId: report._id.toString(),
        failedCount,
        adminCount: recipients.length,
      });
    }
  } catch (error) {
    logger.error('Failed to route urgent safety report to admins', {
      reportId: report._id.toString(),
      error: error.message,
    });
  }
};

const logReportModeration = async (report, reviewerId, action, metadata = {}, ipAddress, userAgent) => {
  if (!reviewerId) return;
  await auditLogService.createAuditLog({
    actorId: reviewerId,
    action,
    resourceType: 'Report',
    resourceId: report._id,
    ipAddress,
    userAgent,
    metadata: {
      targetType: report.targetType || report.type,
      targetId: report.targetId,
      ...metadata,
    },
  });
};

const createReport = async (reporterId, payload) => {
  const kind = payload.targetType || payload.type;

  if (!kind || !payload.targetId || !payload.reason) {
    throw createError('Target type, target ID, and reason are required.', 400);
  }

  if (kind === 'job' && !(await jobRepository.findById(payload.targetId))) {
    throw createError('Reported job was not found.', 404);
  }
  if (kind === 'post' && !(await postRepository.findById(payload.targetId))) {
    throw createError('Reported post was not found.', 404);
  }
  if (kind === 'comment' && !(await postRepository.findCommentById(payload.targetId))) {
    throw createError('Reported comment was not found.', 404);
  }
  if (kind === 'user') {
    if (reporterId.toString() === payload.targetId.toString()) {
      throw createError('You cannot report your own profile.', 400);
    }
    if (!(await userRepository.findById(payload.targetId))) {
      throw createError('Reported profile was not found.', 404);
    }
  }
  const urgentSafety = payload.reason === 'serious_threat';
  const description = (payload.description || '').trim();
  if (urgentSafety && description.length < 20) {
    throw createError('Serious threat reports require at least 20 characters of detail.', 400);
  }
  if (await reportRepository.existsForReporterAndTarget({
    reporterId,
    targetType: kind,
    targetId: payload.targetId,
  })) {
    throw createError('You have already reported this content.', 409);
  }

  const reportData = {
    ...payload,
    description,
    urgentSafety,
    reporter: reporterId,
    reporterId,
    targetType: kind,
    type: kind,
    dedupeKey: `${reporterId.toString()}:${kind}:${payload.targetId.toString()}`,
    status: 'pending',
  };
  delete reportData.priority;

  try {
    const report = await reportRepository.create(reportData);
    if (urgentSafety) await notifyAdminsAboutUrgentReport(report);
    return report;
  } catch (error) {
    if (error?.code === 11000) {
      throw createError('You have already reported this content.', 409);
    }
    throw error;
  }
};

const getReport = async (reportId, userId, isAdmin = false) => {
  const report = await reportRepository.findById(reportId);

  if (!report) {
    throw createError('Report not found.', 404);
  }

  const ownerId =
    getEntityId(report.reporter) ||
    getEntityId(report.reporterId);

  if (!isAdmin && ownerId && ownerId !== userId.toString()) {
    throw createError('You do not have access to this report.', 403);
  }

  return report;
};

const listMyReports = async (reporterId, query = {}) => {
  const pagination = getPagination(query.page, query.limit);

  const result = await reportRepository.findByReporter(reporterId, {
    ...query,
    skip: pagination.skip,
    limit: pagination.limit,
  });

  return {
    reports: result.items,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total: result.total,
    }),
  };
};

const listReports = async (query = {}) => {
  const pagination = getPagination(query.page, query.limit);

  const result = await reportRepository.findAll({
    ...query,
    skip: pagination.skip,
    limit: pagination.limit,
  });

  return {
    reports: result.items,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total: result.total,
    }),
  };
};

const listReportCases = async (query = {}) => {
  const pagination = getPagination(query.page, query.limit);
  const result = await reportRepository.findCases({
    ...query,
    skip: pagination.skip,
    limit: pagination.limit,
  });

  return {
    cases: result.items.map((reportCase) => ({
      ...reportCase,
      priority: getCasePriority(reportCase.reportCount),
    })),
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total: result.total,
    }),
  };
};

const getReportCase = async (targetType, targetId, query = {}) => {
  const pagination = getPagination(query.page, query.limit, 100);
  const result = await reportRepository.findCaseDetails(targetType, targetId, {
    page: pagination.page,
    limit: pagination.limit,
    skip: pagination.skip,
  });

  if (!result) {
    throw createError('Report case not found.', 404);
  }
  if (result.reportCount < 3 && !result.isUrgent) {
    throw createError('Report case not found.', 404);
  }

  return {
    ...result,
    priority: getCasePriority(result.reportCount),
  };
};

const moderateReportCase = async ({
  targetType,
  targetId,
  status,
  action = 'none',
  resolution = '',
  adminId,
  ipAddress,
  userAgent,
}) => {
  const caseDetails = await getReportCase(targetType, targetId, {
    page: 1,
    limit: 1,
  });
  if (!['pending', 'under_review'].includes(caseDetails.caseStatus)) {
    throw createError('This report case has already been finalized.', 409);
  }
  if (action !== 'none' && status !== 'resolved') {
    throw createError('Moderation actions require resolving the report case.', 400);
  }

  const ownerId = getEntityId(caseDetails.owner) ||
    (targetType === 'user' ? targetId : null);

  if (action === 'remove_content') {
    if (targetType === 'post') {
      const post = await postRepository.setModerationStatus(
        targetId,
        true,
        resolution.trim() || 'Removed after moderation review.',
        adminId,
      );
      if (!post) {
        throw createError('Reported post was not found.', 404);
      }
    } else if (targetType === 'comment') {
      const comment = await postRepository.removeReportedComment(targetId);
      if (!comment) {
        throw createError('Reported comment was not found.', 404);
      }
    } else if (targetType === 'job') {
      const job = await jobRepository.setBlocked(
        targetId,
        true,
        resolution.trim() || 'This job listing was removed after moderation review.',
      );
      if (!job) {
        throw createError('Reported job was not found.', 404);
      }
    } else {
      throw createError('Only reported posts and jobs can be removed.', 400);
    }
  } else if (action === 'warn_user') {
    if (!ownerId) {
      throw createError('The content owner could not be identified for a warning.', 409);
    }
    await notificationService.createNotification({
      recipientId: ownerId,
      senderId: adminId,
      type: 'system',
      title: 'Content moderation warning',
      message: resolution.trim() || 'Our moderation team reviewed a report about your content and issued a warning.',
      resourceType: targetType,
      resourceId: targetId,
      data: { targetType, action: 'warn_user' },
    });
  } else if (action === 'restrict_account') {
    if (!ownerId) {
      throw createError('The content owner could not be identified for an account restriction.', 409);
    }
    const updatedUser = await userRepository.updateById(ownerId, {
      status: 'suspended',
    });
    if (!updatedUser) {
      throw createError('Content owner account was not found.', 404);
    }
    await notificationService.createNotification({
      recipientId: ownerId,
      senderId: adminId,
      type: 'system',
      title: 'Account restricted',
      message: resolution.trim() || 'Your account was suspended following a moderation review.',
      resourceType: targetType,
      resourceId: targetId,
      data: { targetType, action: 'restrict_account' },
    });
  }

  const reportUpdate = {
    status: status === 'under_review' ? 'reviewing' : status,
    reviewedBy: adminId,
    reviewedAt: new Date(),
    resolution: resolution.trim() || null,
  };
  if (status !== 'under_review') {
    reportUpdate.resolvedAt = new Date();
  }

  const updateResult = await reportRepository.updateCaseReports(
    targetType,
    targetId,
    reportUpdate,
  );
  const updatedCount = updateResult.modifiedCount ?? updateResult.nModified ?? 0;
  if (updatedCount === 0) {
    throw createError('This report case has already been finalized.', 409);
  }

  await auditLogService.createAuditLog({
    actorId: adminId,
    action: 'REPORT_CASE_MODERATED',
    resourceType: 'ReportCase',
    resourceId: targetId,
    ipAddress,
    userAgent,
    metadata: {
      targetType,
      reportCount: caseDetails.reportCount,
      status: reportUpdate.status,
      action,
      resolution: resolution.trim(),
    },
  });

  return getReportCase(targetType, targetId, {
    page: 1,
    limit: 50,
  });
};

const updateReport = async (reportId, payload, reviewerId = null, ipAddress, userAgent) => {
  const report = await reportRepository.findById(reportId);

  if (!report) {
    throw createError('Report not found.', 404);
  }

  if (payload.status && !REPORT_STATUSES.includes(payload.status)) {
    throw createError('Invalid report status.', 400);
  }

  if (
    ['resolved', 'rejected', 'dismissed'].includes(report.status) &&
    payload.status &&
    payload.status !== report.status
  ) {
    throw createError(
      'A finalized report cannot be reopened or changed.',
      409,
    );
  }

  const update = { ...payload };
  if (reviewerId && !update.reviewedBy) {
    update.reviewedBy = reviewerId;
    update.reviewedAt = new Date();
  }

  const updatedReport = await reportRepository.updateById(reportId, update);
  await logReportModeration(report, reviewerId, 'REPORT_UPDATED', {
    status: update.status || report.status,
    priority: update.priority || report.priority,
  }, ipAddress, userAgent);
  return updatedReport;
};

const startReview = async (reportId, reviewerId = null, ipAddress, userAgent) => {
  const report = await reportRepository.findById(reportId);

  if (!report) {
    throw createError('Report not found.', 404);
  }

  if (!['pending', 'investigating'].includes(report.status)) {
    throw createError('Only pending reports can enter review.', 409);
  }

  const update = {
    status: 'reviewing',
  };

  if (reviewerId) {
    update.reviewedBy = reviewerId;
    update.reviewedAt = new Date();
  }

  const updatedReport = await reportRepository.updateById(reportId, update);
  await logReportModeration(report, reviewerId, 'REPORT_REVIEW_STARTED', {
    status: update.status,
  }, ipAddress, userAgent);
  return updatedReport;
};

const resolveReport = async (reportId, resolution = '', reviewerId = null, ipAddress, userAgent) => {
  const report = await reportRepository.findById(reportId);

  if (!report) {
    throw createError('Report not found.', 404);
  }

  if (!['pending', 'investigating', 'reviewing'].includes(report.status)) {
    throw createError('Only open reports can be resolved.', 409);
  }

  const update = {
    status: 'resolved',
    resolution,
    resolvedAt: new Date(),
  };

  if (reviewerId) {
    update.reviewedBy = reviewerId;
    update.reviewedAt = new Date();
  }

  const updatedReport = await reportRepository.updateById(reportId, update);
  await logReportModeration(report, reviewerId, 'REPORT_RESOLVED', {
    resolution,
  }, ipAddress, userAgent);
  return updatedReport;
};

const rejectReport = async (reportId, resolution = '', reviewerId = null, ipAddress, userAgent) => {
  const report = await reportRepository.findById(reportId);

  if (!report) {
    throw createError('Report not found.', 404);
  }

  if (!['pending', 'investigating', 'reviewing'].includes(report.status)) {
    throw createError('Only open reports can be rejected.', 409);
  }

  const update = {
    status: 'rejected',
    resolution,
    resolvedAt: new Date(),
  };

  if (reviewerId) {
    update.reviewedBy = reviewerId;
    update.reviewedAt = new Date();
  }

  const updatedReport = await reportRepository.updateById(reportId, update);
  await logReportModeration(report, reviewerId, 'REPORT_REJECTED', {
    resolution,
  }, ipAddress, userAgent);
  return updatedReport;
};

const dismissReport = async (reportId, resolution = '', reviewerId = null, ipAddress, userAgent) => {
  const report = await reportRepository.findById(reportId);

  if (!report) {
    throw createError('Report not found.', 404);
  }

  if (!['pending', 'investigating', 'reviewing'].includes(report.status)) {
    throw createError('Only open reports can be dismissed.', 409);
  }

  const update = {
    status: 'dismissed',
    resolution,
    resolvedAt: new Date(),
  };

  if (reviewerId) {
    update.reviewedBy = reviewerId;
    update.reviewedAt = new Date();
  }

  const updatedReport = await reportRepository.updateById(reportId, update);
  await logReportModeration(report, reviewerId, 'REPORT_DISMISSED', {
    resolution,
  }, ipAddress, userAgent);
  return updatedReport;
};

const deleteReport = async (reportId, reporterId) => {
  const report = await reportRepository.findById(reportId);

  if (!report) {
    throw createError('Report not found.', 404);
  }

  const ownerId =
    getEntityId(report.reporter) ||
    getEntityId(report.reporterId);

  if (ownerId && ownerId !== reporterId.toString()) {
    throw createError('You do not have access to this report.', 403);
  }

  if (report.status !== 'pending') {
    throw createError('Only pending reports can be deleted.', 409);
  }

  await reportRepository.deleteById(reportId);

  return {
    deleted: true,
    reportId,
  };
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
  getCasePriority,
};
