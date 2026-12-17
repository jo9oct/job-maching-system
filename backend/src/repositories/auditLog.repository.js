import AuditLog from '../models/AuditLog.js';

const create = async (data) => {
  const actorId = data.actorId || data.user || null;
  const resourceType = data.resourceType || data.resource || 'System';
  const status = data.status || 'success';

  return AuditLog.create({
    actorId,
    action: data.action,
    resourceType,
    resourceId: data.resourceId || null,
    status,
    metadata: data.metadata || {},
    ipAddress: data.ipAddress || null,
    userAgent: data.userAgent || null,
  });
};

const findById = async (id) => {
  return AuditLog.findById(id)
    .populate('actorId', 'firstName lastName email userName role profileImage')
    .lean();
};

const findAll = async ({
  page = 1,
  limit = 50,
  user,
  actorId,
  action,
  resource,
  resourceType,
  resourceId,
  status,
  search,
  startDate,
  endDate,
} = {}) => {
  const filter = {};

  const targetActor = actorId || user;
  if (targetActor) {
    filter.actorId = targetActor;
  }

  if (action) {
    filter.action = action;
  }

  const targetResource = resourceType || resource;
  if (targetResource) {
    filter.resourceType = targetResource;
  }

  if (resourceId) {
    filter.resourceId = resourceId;
  }

  if (status) {
    filter.status = status;
  }

  if (search && search.trim()) {
    const searchRegex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { action: searchRegex },
      { resourceType: searchRegex },
      { ipAddress: searchRegex },
    ];
  }

  if (startDate || endDate) {
    filter.createdAt = {};

    if (startDate) {
      filter.createdAt.$gte = new Date(startDate);
    }

    if (endDate) {
      filter.createdAt.$lte = new Date(endDate);
    }
  }

  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, parseInt(limit, 10) || 50);
  const skip = (parsedPage - 1) * parsedLimit;

  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('actorId', 'firstName lastName email userName role profileImage')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page: parsedPage,
    limit: parsedLimit,
  };
};

const findByUser = async (userId, query = {}) => {
  return findAll({
    ...query,
    actorId: userId,
  });
};

const deleteById = async (id) => {
  return AuditLog.findByIdAndDelete(id).lean();
};

const getStats = async () => {
  const [total, successCount, failureCount, topActions] = await Promise.all([
    AuditLog.countDocuments(),
    AuditLog.countDocuments({ status: 'success' }),
    AuditLog.countDocuments({ status: 'failure' }),
    AuditLog.aggregate([
      { $group: { _id: '$action', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
  ]);

  return {
    total,
    success: successCount,
    failure: failureCount,
    topActions,
  };
};

export default {
  create,
  findById,
  findAll,
  findByUser,
  deleteById,
  getStats,
};
