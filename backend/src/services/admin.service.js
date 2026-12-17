import userRepository from '../repositories/user.repository.js';
import jobRepository from '../repositories/job.repository.js';
import postRepository from '../repositories/post.repository.js';
import reportRepository from '../repositories/report.repository.js';
import advertisementRepository from '../repositories/advertisement.repository.js';
import advertisementPricingService from './advertisementPricing.service.js';
import { getAvailabilityForRange } from './advertisementAvailability.service.js';
import auditLogRepository from '../repositories/auditLog.repository.js';
import auditLogService from './auditLog.service.js';
import notificationService from './notification.service.js';
import advertisementService from './advertisement.service.js';
import systemSettingRepository from '../repositories/systemSetting.repository.js';
import platformSettingsService from './platformSettings.service.js';
import jobService from './job.service.js';
import Payment from '../models/Payment.js';
import Subscription from '../models/Subscription.js';
import JobApplication from '../models/JobApplication.js';
import Advertisement from '../models/Advertisement.js';
import {
  getPagination,
  buildPaginationMeta,
} from '../utils/pagination.js';

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.isOperational = true;
  return error;
};

const getUser = async (userId) => {
  const user = await userRepository.findById(userId);

  if (!user) {
    throw createError('User not found.', 404);
  }

  return user;
};

const listUsers = async (query = {}) => {
  const pagination = getPagination(query.page, query.limit);
  const filter = {};

  if (query.status) {
    filter.status = query.status;
  }
  if (query.approvalStatus) {
    filter.approvalStatus = query.approvalStatus;
  }
  if (query.role) {
    filter.role = query.role;
  }

  const result = await userRepository.findAll({
    filter,
    skip: pagination.skip,
    limit: pagination.limit,
  });

  return {
    users: result.items,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total: result.total,
    }),
  };
};

const updateUserStatus = async (userId, status) => {
  const user = await getUser(userId);

  if (user.status === 'deleted') {
    throw createError('Deleted users cannot be modified.', 409);
  }

  return userRepository.updateById(
    userId,
    { status },
  );
};

const updateUserRole = async (userId, role) => {
  const user = await getUser(userId);

  if (user.status === 'deleted') {
    throw createError('Deleted users cannot be modified.', 409);
  }

  return userRepository.updateById(
    userId,
    { role },
  );
};

const getJob = async (jobId) => {
  const job = await jobRepository.findById(jobId);

  if (!job) {
    throw createError('Job not found.', 404);
  }

  return job;
};

const listJobs = async (query = {}) => {
  const pagination = getPagination(query.page, query.limit);
  const filter = {};

  if (query.status) {
    filter.status = query.status;
  }
  if (query.approvalStatus) {
    filter.approvalStatus = query.approvalStatus;
  }
  if (query.blocked === 'blocked') {
    filter.isBlocked = true;
  } else if (query.blocked === 'unblocked') {
    filter.isBlocked = { $ne: true };
  }

  const result = await jobRepository.findAll({
    filter,
    skip: pagination.skip,
    limit: pagination.limit,
  });

  return {
    jobs: result.items,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total: result.total,
    }),
  };
};

const listMediaPosts = async (query = {}) => {
  const pagination = getPagination(query.page, query.limit);
  const result = await postRepository.findAllForAdmin({
    skip: pagination.skip,
    limit: pagination.limit,
    status: query.status,
    search: query.search,
  });

  return {
    posts: result.items,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total: result.total,
    }),
  };
};

const setMediaPostRemoved = async (
  postId,
  removed,
  reason,
  adminId,
  ipAddress,
  userAgent,
) => {
  const existing = await postRepository.findByIdForAdmin(postId);
  if (!existing) {
    const error = createError('Post not found.', 404);
    throw error;
  }
  if (removed && existing.moderationStatus === 'removed') {
    throw createError('Post is already removed by moderation.', 409);
  }
  if (removed && existing.deletedAt) {
    throw createError('A post already deleted by its owner cannot be removed again.', 409);
  }
  if (!removed && existing.moderationStatus !== 'removed') {
    throw createError('Only posts removed by moderation can be restored.', 409);
  }
  if (removed && (!reason || reason.trim().length < 10)) {
    throw createError('A removal reason of at least 10 characters is required.');
  }

  const post = await postRepository.setModerationStatus(
    postId,
    removed,
    reason?.trim() || '',
    adminId,
  );
  if (!post) {
    throw createError('Post moderation status changed. Refresh and try again.', 409);
  }

  await auditLogService.createAuditLog({
    actorId: adminId,
    action: removed ? 'MEDIA_POST_REMOVED' : 'MEDIA_POST_RESTORED',
    resourceType: 'Post',
    resourceId: postId,
    ipAddress,
    userAgent,
    metadata: {
      reason: reason?.trim() || '',
      removed,
    },
  });

  return post;
};

const setMediaPostBlocked = async (
  postId,
  blocked,
  reason,
  adminId,
  ipAddress,
  userAgent,
) => {
  const existing = await postRepository.findByIdForAdmin(postId);
  if (!existing) {
    throw createError('Post not found.', 404);
  }
  if (!blocked && existing.reviewRequest?.status === 'pending') {
    return decideMediaPostReview(postId, 'approve', '', adminId, ipAddress, userAgent);
  }
  if (blocked && existing.deletedAt) {
    throw createError('A post deleted by its owner cannot be blocked.', 409);
  }
  if (blocked && existing.isBlocked) {
    throw createError('Post is already blocked.', 409);
  }
  if (!blocked && !existing.isBlocked) {
    throw createError('Post is not blocked.', 409);
  }
  if (blocked && (!reason || reason.trim().length < 10)) {
    throw createError('A block reason of at least 10 characters is required.');
  }

  const post = await postRepository.setBlocked(
    postId,
    blocked,
    reason?.trim() || '',
    adminId,
  );
  if (!post) {
    throw createError('Post moderation status changed. Refresh and try again.', 409);
  }

  const ownerId = existing.authorId?._id || existing.authorId || existing.author?._id || existing.author;
  await auditLogService.createAuditLog({
    actorId: adminId,
    action: blocked ? 'MEDIA_POST_BLOCKED' : 'MEDIA_POST_UNBLOCKED',
    resourceType: 'Post',
    resourceId: postId,
    ipAddress,
    userAgent,
    metadata: {
      reason: blocked ? reason.trim() : existing.blockReason || '',
      blocked,
    },
  });
  if (ownerId) {
    await notificationService.createNotification({
      recipientId: ownerId,
      senderId: adminId,
      type: 'system',
      title: blocked ? 'Post blocked by moderation' : 'Post unblocked',
      message: blocked
        ? `Your post was blocked. Reason: ${reason.trim()}`
        : 'Your post is visible again.',
      resourceType: 'post',
      resourceId: postId,
      data: { action: blocked ? 'block' : 'unblock', reason: blocked ? reason.trim() : '' },
    });
  }
  return post;
};

const decideMediaPostReview = async (
  postId,
  decision,
  decisionReason,
  adminId,
  ipAddress,
  userAgent,
) => {
  const existing = await postRepository.findByIdForAdmin(postId);
  if (!existing?.isBlocked || existing.reviewRequest?.status !== 'pending') {
    throw createError('There is no pending review request for this blocked post.', 409);
  }

  const post = await postRepository.decideReviewRequest(
    postId,
    decision,
    decisionReason?.trim() || '',
    adminId,
  );
  if (!post) {
    throw createError('The post review request has already been decided.', 409);
  }

  const ownerId = existing.authorId?._id || existing.authorId || existing.author?._id || existing.author;
  await auditLogService.createAuditLog({
    actorId: adminId,
    action: decision === 'approve' ? 'MEDIA_POST_REVIEW_APPROVED' : 'MEDIA_POST_REVIEW_REJECTED',
    resourceType: 'Post',
    resourceId: postId,
    ipAddress,
    userAgent,
    metadata: { decision, decisionReason: decisionReason?.trim() || '' },
  });
  if (ownerId) {
    await notificationService.createNotification({
      recipientId: ownerId,
      senderId: adminId,
      type: 'system',
      title: decision === 'approve' ? 'Post review approved' : 'Post review declined',
      message: decision === 'approve'
        ? decisionReason?.trim() || 'Your post has been approved and unblocked.'
        : decisionReason?.trim() || 'Your post remains blocked after review.',
      resourceType: 'post',
      resourceId: postId,
      data: { action: decision, decisionReason: decisionReason?.trim() || '' },
    });
  }
  return post;
};

const updateJobStatus = async (
  jobId,
  status,
) => {
  await getJob(jobId);

  return jobRepository.updateByIdForOwner
    ? jobRepository.updateByIdForOwner(jobId, null, { status })
    : jobRepository.findMany
    ? (await import('../models/Job.js')).default.findByIdAndUpdate(jobId, { status }, { new: true })
    : null;
};

const setJobBlocked = async (jobId, isBlocked, reason, adminId) => {
  const existingJob = await getJob(jobId);
  if (!isBlocked && existingJob.reviewRequest?.status === 'pending') {
    return decideJobReview(jobId, 'approve', '', adminId);
  }
  if (isBlocked && (!reason || reason.trim().length < 10)) {
    throw createError('A block reason of at least 10 characters is required.');
  }
  const job = await jobRepository.setBlocked(jobId, isBlocked, reason);

  if (!job) {
    throw createError('Job not found.', 404);
  }

  return job;
};

const decideJobReview = async (
  jobId,
  decision,
  decisionReason,
  adminId,
) => {
  const existingJob = await getJob(jobId);
  if (!existingJob.isBlocked || existingJob.reviewRequest?.status !== 'pending') {
    throw createError('There is no pending review request for this blocked job.', 409);
  }

  const job = await jobRepository.decideReviewRequest(
    jobId,
    decision,
    decisionReason,
    adminId,
  );
  if (!job) {
    throw createError('The review request has already been decided.', 409);
  }

  return job;
};

const decideJobApproval = async (
  jobId,
  decision,
  decisionReason,
  adminId,
) => {
  const job = await jobService.decideJobApproval(
    jobId,
    decision,
    decisionReason,
    adminId,
  );
  const employerId = job.employer?._id || job.employer || job.employerId;
  if (employerId) {
    await notificationService.createNotification({
      recipientId: employerId,
      senderId: adminId,
      type: 'system',
      title: decision === 'approve' ? 'Job listing approved' : 'Job listing not approved',
      message: decision === 'approve'
        ? decisionReason?.trim() || 'Your job listing has been approved and is now live.'
        : decisionReason?.trim() || 'Your job listing needs changes before it can be published.',
      resourceType: 'job',
      resourceId: jobId,
      data: { action: decision, decisionReason: decisionReason?.trim() || '' },
    });
  }
  return job;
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

const getReport = async (reportId) => {
  const report = await reportRepository.findById(
    reportId,
  );

  if (!report) {
    throw createError('Report not found.', 404);
  }

  return report;
};

const updateReport = async (
  reportId,
  update,
  adminId,
  ipAddress,
  userAgent,
) => {
  await getReport(reportId);

  const report = await reportRepository.updateById(
    reportId,
    update,
  );
  await auditLogService.createAuditLog({
    actorId: adminId,
    action: 'REPORT_UPDATED',
    resourceType: 'Report',
    resourceId: reportId,
    ipAddress,
    userAgent,
    metadata: {
      targetType: report?.targetType || report?.type,
      targetId: report?.targetId,
      status: report?.status,
      priority: report?.priority,
      resolution: report?.resolution,
    },
  });
  return report;
};

const getAdvertisement = async (
  advertisementId,
) => {
  const advertisement =
    await advertisementRepository.findById(
      advertisementId,
    );

  if (!advertisement) {
    throw createError('Advertisement not found.', 404);
  }

  return advertisement;
};

const activateAdvertisement = async (advertisementId, adminId) => (
  advertisementService.activateAdvertisement(advertisementId, adminId)
);

const rejectAdvertisement = async (
  advertisementId,
) => {
  const advertisement =
    await getAdvertisement(advertisementId);

  if (
    advertisement.status !== 'pending_approval'
  ) {
    throw createError(
      'Only advertisements pending approval can be rejected.',
      409,
    );
  }

  return advertisementRepository.updateById(
    advertisementId,
    {
      status: 'rejected',
    },
  );
};

const rescheduleAdvertisement = async (advertisementId, startDate) => (
  advertisementService.rescheduleAdvertisement(advertisementId, startDate)
);

const listAdvertisementSchedule = async ({ startDate, endDate }) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const [advertisements, pricing] = await Promise.all([
    advertisementRepository.findSchedules(start, end),
    advertisementPricingService.getPricing(),
  ]);
  const placements = await Promise.all(
    advertisementPricingService.PLACEMENTS.map(async (placement) => {
      const capacity = pricing.capacities?.[placement];
      if (!capacity) {
        return {
          placement,
          configured: false,
          capacity: null,
          peakOccupancy: null,
          remainingCapacity: null,
        };
      }

      const availability = await getAvailabilityForRange(
        placement,
        start,
        end,
        { capacity },
      );
      return {
        placement,
        configured: true,
        capacity,
        peakOccupancy: availability.peakOccupancy,
        remainingCapacity: availability.remainingCapacity,
      };
    }),
  );
  return { advertisements, placements };
};

const listAuditLogs = async (query = {}) => {
  const pagination = getPagination(query.page, query.limit);

  const result = await auditLogRepository.findAll({
    ...query,
    page: pagination.page,
    limit: pagination.limit,
  });

  return {
    auditLogs: result.items,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total: result.total,
    }),
  };
};

const createSystemSetting = async (
  payload,
) => {
  const key = payload.key.trim().toLowerCase();
  const existing =
    await systemSettingRepository.findByKey(
      key,
    );

  if (existing) {
    throw createError(
      'A system setting with this key already exists.',
      409,
    );
  }

  return systemSettingRepository.create({
    ...payload,
    key,
    value: platformSettingsService.normalizeSettingValue(key, payload.value),
  });
};

const listSystemSettings = async (query = {}) => {
  const pagination = getPagination(query.page, query.limit);

  const result = await systemSettingRepository.findAll({
    ...query,
    skip: pagination.skip,
    limit: pagination.limit,
  });

  return {
    settings: result.items,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total: result.total,
    }),
  };
};

const getSystemSetting = async (key) => {
  const setting =
    await systemSettingRepository.findByKey(
      key,
    );

  if (!setting) {
    throw createError('System setting not found.', 404);
  }

  return setting;
};

const updateSystemSetting = async (
  key,
  update,
) => {
  const normalizedKey = key.trim().toLowerCase();
  await getSystemSetting(normalizedKey);

  return systemSettingRepository.updateByKey(
    normalizedKey,
    {
      ...update,
      value: platformSettingsService.normalizeSettingValue(
        normalizedKey,
        update.value,
      ),
    },
  );
};

const upsertSystemSetting = async (
  key,
  update,
) => {
  const normalizedKey = key.trim().toLowerCase();
  return systemSettingRepository.upsertByKey(normalizedKey, {
    ...update,
    value: platformSettingsService.normalizeSettingValue(
      normalizedKey,
      update.value,
    ),
  });
};

const deleteSystemSetting = async (key) => {
  await getSystemSetting(key);

  await systemSettingRepository.deleteByKey(
    key,
  );

  return {
    deleted: true,
    key,
  };
};

const listAdvertisements = async (query = {}) => {
  const pagination = getPagination(query.page, query.limit);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.placement) filter.placement = query.placement;

  const [items, total] = await Promise.all([
    Advertisement.find(filter)
      .populate('advertiserId', 'firstName lastName email role')
      .populate('paymentId', 'txRef amount currency status verificationStatus chapaReference')
      .sort({ createdAt: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Advertisement.countDocuments(filter),
  ]);

  return {
    advertisements: items,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total,
    }),
  };
};

const getDashboard = async () => {
  const [
    usersTotal,
    activeUsers,
    suspendedUsers,
    employers,
    candidates,
    reportsResult,
    adsResult,
    jobsTotal,
    activeJobs,
    draftJobs,
    closedJobs,
    applicationsTotal,
    activeSubscriptions,
    successfulPayments,
    paymentRevenue,
    auditLogsResult,
  ] = await Promise.all([
    userRepository.count ? userRepository.count() : 0,
    userRepository.count ? userRepository.count({ status: 'active' }) : 0,
    userRepository.count ? userRepository.count({ status: 'suspended' }) : 0,
    userRepository.count ? userRepository.count({ role: 'employer' }) : 0,
    userRepository.count ? userRepository.count({ role: { $in: ['user', 'job_seeker'] } }) : 0,
    reportRepository.findAll({ page: 1, limit: 1 }).catch(() => ({ total: 0 })),
    advertisementRepository.findActive({ page: 1, limit: 1 }).catch(() => ({ total: 0 })),
    jobRepository.count ? jobRepository.count({}) : 0,
    jobRepository.count ? jobRepository.count({ status: 'open' }) : 0,
    jobRepository.count ? jobRepository.count({ status: 'draft' }) : 0,
    jobRepository.count ? jobRepository.count({ status: 'closed' }) : 0,
    JobApplication.countDocuments(),
    Subscription.countDocuments({ status: 'active' }),
    Payment.countDocuments({ status: { $in: ['successful', 'success', 'completed'] } }),
    Payment.aggregate([
      { $match: { status: { $in: ['successful', 'success', 'completed'] } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    auditLogRepository.findAll({ page: 1, limit: 1 }).catch(() => ({ total: 0 })),
  ]);

  return {
    totals: {
      users: usersTotal,
      activeUsers,
      suspendedUsers,
      employers,
      candidates,
      reports: reportsResult.total ?? 0,
      activeAdvertisements: adsResult.total ?? 0,
      jobs: jobsTotal,
      activeJobs,
      draftJobs,
      closedJobs,
      applications: applicationsTotal,
      activeSubscriptions,
      successfulPayments,
      revenue: paymentRevenue?.[0]?.total || 0,
      auditLogs: auditLogsResult.total ?? 0,
    },
  };
};

export default {
  getUser,
  listUsers,
  updateUserStatus,
  updateUserRole,
  getJob,
  listJobs,
  listMediaPosts,
  setMediaPostRemoved,
  setMediaPostBlocked,
  decideMediaPostReview,
  updateJobStatus,
  setJobBlocked,
  decideJobReview,
  decideJobApproval,
  listReports,
  getReport,
  updateReport,
  getAdvertisement,
  activateAdvertisement,
  rejectAdvertisement,
  rescheduleAdvertisement,
  listAdvertisementSchedule,
  listAuditLogs,
  createSystemSetting,
  listSystemSettings,
  getSystemSetting,
  updateSystemSetting,
  upsertSystemSetting,
  deleteSystemSetting,
  getDashboard,
  listAdvertisements,
};
