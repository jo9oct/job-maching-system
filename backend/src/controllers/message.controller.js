import asyncHandler from '../utils/asyncHandler.js';
import messageService from '../services/message.service.js';
import { successResponse } from '../utils/response.js';

const sendMessage = asyncHandler(async (req, res) => {
  const message = await messageService.sendMessage({
    senderId: req.user._id,
    recipientId: req.body.recipientId,
    content: req.body.content,
    messageType: req.body.messageType,
    attachment: req.body.attachment,
    replyToId: req.body.replyToId,
  });

  return successResponse(res, {
    statusCode: 201,
    message: 'Message sent successfully.',
    data: { message },
  });
});

const getConversation = asyncHandler(async (req, res) => {
  const result = await messageService.getConversation({
    userId: req.user._id,
    otherUserId: req.params.userId,
    page: req.query.page,
    limit: req.query.limit,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Conversation retrieved successfully.',
    data: { messages: result.messages },
    meta: { pagination: result.pagination },
  });
});

const getConversations = asyncHandler(async (req, res) => {
  const result = await messageService.getConversations(req.user._id);

  return successResponse(res, {
    statusCode: 200,
    message: 'Conversations list retrieved successfully.',
    data: result,
  });
});

const getInbox = asyncHandler(async (req, res) => {
  const result = await messageService.getInbox({
    userId: req.user._id,
    page: req.query.page,
    limit: req.query.limit,
    unreadOnly: req.query.unreadOnly,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Inbox retrieved successfully.',
    data: {
      messages: result.messages,
      unreadCount: result.unreadCount,
    },
    meta: { pagination: result.pagination },
  });
});

const getUnreadCount = asyncHandler(async (req, res) => {
  const unreadCount = await messageService.getUnreadCount(req.user._id);

  return successResponse(res, {
    statusCode: 200,
    message: 'Unread count retrieved successfully.',
    data: { unreadCount },
  });
});

const getMessageById = asyncHandler(async (req, res) => {
  const message = await messageService.getMessageById({
    messageId: req.params.messageId,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Message retrieved successfully.',
    data: { message },
  });
});

const getMessageAttachment = asyncHandler(async (req, res) => {
  const download = req.query.download === 'true';
  const attachment = await messageService.getMessageAttachment({
    messageId: req.params.messageId,
    userId: req.user._id,
    download,
  });
  const filename = attachment.name
    .replace(/[\\/"\r\n]/g, '_')
    .slice(0, 180) || 'document.pdf';

  res.setHeader(
    'Content-Type',
    download ? 'application/octet-stream' : 'application/pdf',
  );
  res.setHeader(
    'Content-Disposition',
    `${download ? 'attachment' : 'inline'}; filename="${filename}"`,
  );
  res.setHeader('Content-Length', attachment.buffer.length);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(200).send(attachment.buffer);
});

const getPdfViewUrl = asyncHandler(async (req, res) => {
  const result = await messageService.getPdfViewUrl({
    messageId: req.params.messageId,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'PDF view URL retrieved successfully.',
    data: result,
  });
});

const markAsRead = asyncHandler(async (req, res) => {
  const message = await messageService.markAsRead({
    messageId: req.params.messageId,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Message marked as read.',
    data: { message },
  });
});

const markConversationAsRead = asyncHandler(async (req, res) => {
  const result = await messageService.markConversationAsRead({
    userId: req.user._id,
    otherUserId: req.params.userId,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Conversation marked as read.',
    data: result,
  });
});

const markConversationAsUnread = asyncHandler(async (req, res) => {
  const result = await messageService.markConversationAsUnread({
    userId: req.user._id,
    otherUserId: req.params.userId,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Conversation marked as unread.',
    data: result,
  });
});

const deleteConversation = asyncHandler(async (req, res) => {
  const result = await messageService.deleteConversation({
    userId: req.user._id,
    otherUserId: req.params.userId,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Conversation deleted successfully.',
    data: result,
  });
});

const deleteMessage = asyncHandler(async (req, res) => {
  const message = await messageService.deleteMessage({
    messageId: req.params.messageId,
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Message deleted successfully.',
    data: { message },
  });
});

export default {
  sendMessage,
  getConversation,
  getConversations,
  getInbox,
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
