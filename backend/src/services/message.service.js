import { randomUUID } from 'node:crypto';
import messageRepository from '../repositories/message.repository.js';
import connectionService from './connection.service.js';
import connectionRepository from '../repositories/connection.repository.js';
import cloudinaryProvider from '../providers/cloudinary.provider.js';
import env from '../config/env.js';
import platformSettingsService from './platformSettings.service.js';
import featureAccessService from './featureAccess.service.js';

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const getEntityId = (entity) => {
  if (!entity) return null;
  if (typeof entity === 'string') return entity;
  if (entity._id) return entity._id.toString();
  return entity.toString();
};

const sendMessage = async ({
  senderId,
  recipientId,
  content,
  messageType = 'text',
  attachment = null,
  replyToId = null,
}) => {
  if (senderId.toString() === recipientId.toString()) {
    throw createError('You cannot send a message to yourself.', 400);
  }

  if (replyToId) {
    const repliedMessage = await messageRepository.findById(replyToId);
    if (!repliedMessage || repliedMessage.deletedAt) {
      throw createError('The message you are replying to was not found.', 404);
    }

    const originalSenderId =
      getEntityId(repliedMessage.senderId) || getEntityId(repliedMessage.sender);
    const originalRecipientId =
      getEntityId(repliedMessage.recipientId) || getEntityId(repliedMessage.recipient);
    const sameConversation =
      (originalSenderId === senderId.toString() && originalRecipientId === recipientId.toString()) ||
      (originalSenderId === recipientId.toString() && originalRecipientId === senderId.toString());

    if (!sameConversation) {
      throw createError('You can only reply to a message in this conversation.', 400);
    }
  }

  let attachmentReservation = null;
  if (attachment) {
    const attachmentSize = Number(attachment.size);
    if (!Number.isFinite(attachmentSize) || attachmentSize < 0) {
      throw createError('A valid message attachment size is required.', 400);
    }
    const access = await featureAccessService.getAccess(senderId);
    const platformMaxBytes = await platformSettingsService.getMaxMessageAttachmentSizeBytes();
    const planMaxBytes = Number(access.limits.maxAttachmentSizeMb) * 1024 * 1024;
    const maxBytes = Math.min(platformMaxBytes, planMaxBytes);
    if (attachmentSize > maxBytes) {
      throw createError('Message attachment exceeds the allowed size for your plan.', 413);
    }
    await featureAccessService.consumeLimit(
      senderId,
      'attachments',
      Number(access.limits.attachmentsPerPeriod),
    );
    attachmentReservation = { periodKey: access.usage.periodStartsAt };
  }

  try {
    const connected = await connectionService.areUsersConnected(senderId, recipientId);
    if (!connected) {
      const existing = await connectionRepository.findBetweenUsers(senderId, recipientId);
      if (existing) {
        existing.status = 'accepted';
        existing.connectedAt = existing.connectedAt || new Date();
        await existing.save();
      } else {
        await connectionRepository.create({
          requesterId: senderId,
          recipientId,
          status: 'accepted',
          connectedAt: new Date(),
        });
      }
    }

    return await messageRepository.create({
      senderId,
      recipientId,
      sender: senderId,
      recipient: recipientId,
      content: content.trim(),
      messageType: messageType || 'text',
      attachment: attachment || null,
      replyTo: replyToId,
      readAt: null,
    });
  } catch (error) {
    if (attachmentReservation) {
      await featureAccessService.releaseLimit(
        senderId,
        'attachments',
        attachmentReservation.periodKey,
      );
    }
    throw error;
  }
};

const getConversation = async ({
  userId,
  otherUserId,
  page = 1,
  limit = 50,
}) => {
  const pageNum = Number(page) || 1;
  const limitNum = Number(limit) || 50;

  if (userId.toString() === otherUserId.toString()) {
    throw createError('Invalid conversation participant.', 400);
  }

  const [messages, total] = await Promise.all([
    messageRepository.findConversation(userId, otherUserId, {
      page: pageNum,
      limit: limitNum,
    }),
    messageRepository.countConversation(userId, otherUserId),
  ]);

  return {
    messages,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  };
};

const getInbox = async ({
  userId,
  page = 1,
  limit = 50,
  unreadOnly = false,
}) => {
  const pageNum = Number(page) || 1;
  const limitNum = Number(limit) || 50;
  const isUnreadOnly = Boolean(unreadOnly === true || unreadOnly === 'true');

  const messages = await messageRepository.findByRecipient(userId, {
    page: pageNum,
    limit: limitNum,
    unreadOnly: isUnreadOnly,
  });

  const total = await messageRepository.countByRecipient(userId, {
    unreadOnly: isUnreadOnly,
  });

  const unreadCount = await messageRepository.countUnread(userId);

  return {
    messages,
    unreadCount,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  };
};

const getConversations = async (userId) => {
  const conversations = await messageRepository.findConversationsList(userId);
  return {
    conversations,
  };
};

const getUnreadCount = async (userId) => {
  return messageRepository.countUnread(userId);
};

const getMessageById = async ({ messageId, userId }) => {
  const message = await messageRepository.findById(messageId);

  if (!message) {
    throw createError('Message not found.', 404);
  }

  const senderId =
    getEntityId(message.senderId) || getEntityId(message.sender);
  const recipientId =
    getEntityId(message.recipientId) || getEntityId(message.recipient);

  const currentUserId = userId.toString();
  const hiddenForCurrentUser = message.deletedFor?.some(
    (deletedForUserId) => getEntityId(deletedForUserId) === currentUserId,
  );
  if (hiddenForCurrentUser) {
    throw createError('Message not found.', 404);
  }

  if (senderId !== currentUserId && recipientId !== currentUserId) {
    throw createError(
      'You are not authorized to view this message.',
      403,
    );
  }

  return message;
};

const getMessageAttachment = async ({
  messageId,
  userId,
  download = false,
}) => {
  const message = await getMessageById({ messageId, userId });
  const attachment = message.attachment;
  const isPdfByMetadata =
    attachment?.mimeType?.toLowerCase() === 'application/pdf' ||
    attachment?.name?.toLowerCase().endsWith('.pdf');

  if (!attachment?.url) {
    throw createError('Message attachment not found.', 404);
  }

  let url;
  try {
    url = new URL(attachment.url);
  } catch {
    throw createError('Message attachment URL is invalid.', 400);
  }

  const [cloudName, resourceType, deliveryType, ...assetPath] =
    url.pathname.split('/').filter(Boolean);
  const validCloudinaryUrl =
    url.protocol === 'https:' &&
    !url.port &&
    url.hostname === 'res.cloudinary.com' &&
    (!env.cloudinary.cloudName || cloudName === env.cloudinary.cloudName) &&
    ['image', 'raw', 'video'].includes(resourceType) &&
    deliveryType === 'upload' &&
    assetPath.length > 0;

  if (!validCloudinaryUrl) {
    throw createError('Message attachment source is not supported.', 400);
  }

  let response;
  try {
    response = await fetch(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    throw createError('Unable to retrieve the message attachment.', 502);
  }

  if (!response.ok || !response.body) {
    throw createError('Unable to retrieve the message attachment.', 502);
  }

  const maxBytes =
    await platformSettingsService.getMaxMessageAttachmentSizeBytes();
  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw createError('Message attachment exceeds the allowed size.', 413);
  }

  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw createError('Message attachment exceeds the allowed size.', 413);
    }

    chunks.push(Buffer.from(value));
  }

  const buffer = Buffer.concat(chunks, size);
  const hasPdfSignature = buffer
    .subarray(0, 1024)
    .includes(Buffer.from('%PDF-'));
  if (isPdfByMetadata && !hasPdfSignature) {
    throw createError('The attachment is not a valid PDF.', 502);
  }
  const isPdf = isPdfByMetadata || hasPdfSignature;
  if (!download && !isPdf) {
    throw createError('This attachment is not a PDF.', 415);
  }

  return {
    buffer,
    name: attachment.name || 'attachment',
    mimeType: isPdf ? 'application/pdf' : attachment.mimeType,
  };
};

const getPdfViewUrl = async ({ messageId, userId }) => {
  const message = await getMessageById({ messageId, userId });
  const attachment = message.attachment;
  const isPdf =
    attachment?.mimeType === 'application/pdf' ||
    attachment?.name?.toLowerCase().endsWith('.pdf');

  if (!isPdf || !attachment.url) {
    throw createError('PDF attachment not found.', 404);
  }

  let url;
  try {
    url = new URL(attachment.url);
  } catch {
    throw createError('PDF attachment URL is invalid.', 400);
  }

  const [cloudName, resourceType, deliveryType, ...assetPath] =
    url.pathname.split('/').filter(Boolean);
  const validCloudinaryUrl =
    url.protocol === 'https:' &&
    !url.port &&
    url.hostname === 'res.cloudinary.com' &&
    (!env.cloudinary.cloudName || cloudName === env.cloudinary.cloudName) &&
    ['image', 'raw'].includes(resourceType) &&
    deliveryType === 'upload' &&
    assetPath.length > 0;

  if (!validCloudinaryUrl) {
    throw createError('PDF attachment source is not supported.', 400);
  }

  if (resourceType === 'image') {
    if (!url.pathname.includes('/image/upload/fl_inline/')) {
      url.pathname = url.pathname.replace(
        '/image/upload/',
        '/image/upload/fl_inline/',
      );
    }
    return { url: url.toString() };
  }

  const { buffer } = await getMessageAttachment({
    messageId,
    userId,
    download: false,
  });
  const uploaded = await cloudinaryProvider.uploadBuffer(buffer, {
    folder: env.cloudinary.folder,
    publicId: `message-pdf-${messageId}-${randomUUID()}`,
    resourceType: 'image',
    mimeType: 'application/pdf',
  });
  const updatedAttachment = {
    ...(attachment.toObject?.() || attachment),
    url: uploaded.secure_url,
    publicId: uploaded.public_id,
    mimeType: 'application/pdf',
  };
  const updatedMessage = await messageRepository.updateAttachment(
    messageId,
    updatedAttachment,
  );

  if (!updatedMessage) {
    throw createError('PDF attachment could not be updated.', 500);
  }

  const inlineUrl = new URL(uploaded.secure_url);
  inlineUrl.pathname = inlineUrl.pathname.replace(
    '/image/upload/',
    '/image/upload/fl_inline/',
  );
  return { url: inlineUrl.toString() };
};

const markAsRead = async ({
  messageId,
  userId,
}) => {
  const message = await messageRepository.findById(messageId);

  if (!message) {
    throw createError('Message not found.', 404);
  }

  const recipientId =
    getEntityId(message.recipientId) || getEntityId(message.recipient);

  if (recipientId !== userId.toString()) {
    throw createError(
      'You are not authorized to update this message.',
      403,
    );
  }

  return messageRepository.markAsRead(messageId, userId);
};

const markConversationAsRead = async ({
  userId,
  otherUserId,
}) => {
  const connected = await connectionService.areUsersConnected(
    userId,
    otherUserId,
  );

  if (!connected) {
    throw createError(
      'You can only update messages from accepted connections.',
      403,
    );
  }

  return messageRepository.markConversationAsRead(
    userId,
    otherUserId,
  );
};

const markConversationAsUnread = async ({
  userId,
  otherUserId,
}) => {
  const connected = await connectionService.areUsersConnected(
    userId,
    otherUserId,
  );

  if (!connected) {
    throw createError(
      'You can only update messages from accepted connections.',
      403,
    );
  }

  const result = await messageRepository.markConversationAsUnread(
    userId,
    otherUserId,
  );

  if (!result.matchedCount) {
    throw createError('No incoming message was found in this conversation.', 404);
  }

  return result;
};

const deleteConversation = async ({
  userId,
  otherUserId,
}) => {
  if (userId.toString() === otherUserId.toString()) {
    throw createError('Invalid conversation participant.', 400);
  }

  const result = await messageRepository.deleteConversationForUser(
    userId,
    otherUserId,
  );

  return { deletedCount: result.modifiedCount || 0 };
};

const deleteMessage = async ({
  messageId,
  userId,
}) => {
  const message = await messageRepository.findById(messageId);

  if (!message) {
    throw createError('Message not found.', 404);
  }

  const senderId =
    getEntityId(message.senderId) || getEntityId(message.sender);

  if (senderId !== userId.toString()) {
    throw createError(
      'Only the sender can delete this message.',
      403,
    );
  }

  const deleted = await messageRepository.deleteById(
    messageId,
    userId,
  );

  if (!deleted) {
    throw createError('Message could not be deleted.', 404);
  }

  return deleted;
};

export default {
  sendMessage,
  getConversation,
  getInbox,
  getConversations,
  getUnreadCount,
  getMessageById,
  getMessageAttachment,
  getPdfViewUrl,
  markAsRead,
  markConversationAsRead,
  markConversationAsUnread,
  deleteConversation,
  deleteMessage,
};
