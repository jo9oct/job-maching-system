import asyncHandler from '../utils/asyncHandler.js';
import auditLogService from '../services/auditLog.service.js';
import { successResponse, errorResponse } from '../utils/response.js';
import { getPagination, buildPaginationMeta } from '../utils/pagination.js';
import getClientIp from '../utils/clientIp.js';

const listAuditLogs = asyncHandler(async (req, res) => {
  const pagination = getPagination(req.query.page, req.query.limit);
  const result = await auditLogService.listAuditLogs({
    ...req.query,
    page: pagination.page,
    limit: pagination.limit,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Audit logs retrieved successfully.',
    data: result.items,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total: result.total,
    }),
  });
});

const listMyAuditLogs = asyncHandler(async (req, res) => {
  const pagination = getPagination(req.query.page, req.query.limit);
  const result = await auditLogService.listUserAuditLogs(req.user._id, {
    ...req.query,
    page: pagination.page,
    limit: pagination.limit,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'User audit logs retrieved successfully.',
    data: result.items,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total: result.total,
    }),
  });
});

const getAuditLog = asyncHandler(async (req, res) => {
  const log = await auditLogService.getAuditLogById(req.params.id);

  if (!log) {
    return errorResponse(res, {
      statusCode: 404,
      message: 'Audit log not found.',
    });
  }

  // Non-admins can only view their own logs
  const logActorId = log.actorId?._id ? log.actorId._id.toString() : log.actorId?.toString();
  if (req.user.role !== 'admin' && logActorId !== req.user._id.toString()) {
    return errorResponse(res, {
      statusCode: 403,
      message: 'Access denied to this audit log record.',
    });
  }

  return successResponse(res, {
    statusCode: 200,
    message: 'Audit log retrieved successfully.',
    data: log,
  });
});

const createAuditLog = asyncHandler(async (req, res) => {
  const log = await auditLogService.createAuditLog({
    actorId: req.user?._id || null,
    action: req.body.action,
    resourceType: req.body.resourceType || req.body.resource || 'General',
    resourceId: req.body.resourceId || null,
    status: req.body.status || 'success',
    metadata: req.body.metadata || {},
    ipAddress: getClientIp(req),
    userAgent: req.headers['user-agent'] || null,
  });

  return successResponse(res, {
    statusCode: 201,
    message: 'Audit log recorded successfully.',
    data: log,
  });
});

const deleteAuditLog = asyncHandler(async (req, res) => {
  const log = await auditLogService.deleteAuditLog(req.params.id);

  if (!log) {
    return errorResponse(res, {
      statusCode: 404,
      message: 'Audit log not found or already deleted.',
    });
  }

  return successResponse(res, {
    statusCode: 200,
    message: 'Audit log deleted successfully.',
    data: { id: req.params.id, deleted: true },
  });
});

const getAuditLogStats = asyncHandler(async (req, res) => {
  const stats = await auditLogService.getAuditLogStats();

  return successResponse(res, {
    statusCode: 200,
    message: 'Audit log statistics retrieved successfully.',
    data: stats,
  });
});

export {
  listAuditLogs,
  listMyAuditLogs,
  getAuditLog,
  createAuditLog,
  deleteAuditLog,
  getAuditLogStats,
};

export default {
  listAuditLogs,
  listMyAuditLogs,
  getAuditLog,
  createAuditLog,
  deleteAuditLog,
  getAuditLogStats,
};
