import auditLogRepository from '../repositories/auditLog.repository.js';

const sanitizeMetadata = (metadata = {}) => {
  if (!metadata || typeof metadata !== 'object') {
    return {};
  }

  const sensitiveKeys = new Set([
    'password',
    'passwordHash',
    'token',
    'accessToken',
    'refreshToken',
    'authorization',
    'secret',
    'apiKey',
    'clientSecret',
  ]);

  const sanitized = {};

  for (const [key, value] of Object.entries(metadata)) {
    if (sensitiveKeys.has(key)) {
      continue;
    }

    sanitized[key] = value;
  }

  return sanitized;
};

const createAuditLog = async ({
  actorId,
  user,
  action,
  resourceType,
  resource,
  resourceId,
  status = 'success',
  metadata = {},
  ipAddress,
  userAgent,
}) => {
  return auditLogRepository.create({
    actorId: actorId || user,
    action,
    resourceType: resourceType || resource || 'System',
    resourceId: resourceId || null,
    status: status || 'success',
    metadata: sanitizeMetadata(metadata),
    ipAddress,
    userAgent,
  });
};

const listAuditLogs = async (query = {}) => {
  return auditLogRepository.findAll(query);
};

const listUserAuditLogs = async (userId, query = {}) => {
  return auditLogRepository.findByUser(userId, query);
};

const getAuditLogById = async (id) => {
  return auditLogRepository.findById(id);
};

const deleteAuditLog = async (id) => {
  return auditLogRepository.deleteById(id);
};

const getAuditLogStats = async () => {
  return auditLogRepository.getStats();
};

export default {
  createAuditLog,
  listAuditLogs,
  listUserAuditLogs,
  getAuditLogById,
  deleteAuditLog,
  getAuditLogStats,
};
