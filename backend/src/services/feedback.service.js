import feedbackRepository from '../repositories/feedback.repository.js';
import {
  buildPaginationMeta,
  getPagination,
} from '../utils/pagination.js';

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.isOperational = true;
  return error;
};

const submitFeedback = async (user, payload) => {
  const authenticatedName = user
    ? `${user.firstName || ''} ${user.lastName || ''}`.trim()
    : '';

  return feedbackRepository.create({
    submitterId: user?._id || null,
    submitterName: authenticatedName || payload.name || '',
    contactEmail: user?.email || payload.email || null,
    category: payload.category,
    subject: payload.subject,
    message: payload.message,
    status: 'pending',
  });
};

const listMine = async (submitterId, query = {}) => {
  const pagination = getPagination(query.page, query.limit);
  const result = await feedbackRepository.findBySubmitter(submitterId, pagination);
  return {
    feedback: result.items,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total: result.total,
    }),
  };
};

const listAll = async (query = {}) => {
  const pagination = getPagination(query.page, query.limit);
  const result = await feedbackRepository.findAll({
    category: query.category,
    status: query.status,
    ...pagination,
  });
  return {
    feedback: result.items,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total: result.total,
    }),
  };
};

const updateAsAdmin = async (feedbackId, payload, adminId) => {
  const existing = await feedbackRepository.findById(feedbackId);
  if (!existing) throw createError('Feedback not found.', 404);

  const update = {};
  if (payload.status !== undefined) {
    update.status = payload.status;
    update.statusUpdatedBy = adminId;
    update.statusUpdatedAt = new Date();
  }
  if (payload.adminResponse !== undefined) {
    update.adminResponse = payload.adminResponse;
    update.respondedBy = payload.adminResponse ? adminId : null;
    update.respondedAt = payload.adminResponse ? new Date() : null;
  }

  const result = await feedbackRepository.updateById(feedbackId, update);
  if (!result) throw createError('Feedback not found.', 404);
  return result;
};

export default {
  submitFeedback,
  listMine,
  listAll,
  updateAsAdmin,
};
