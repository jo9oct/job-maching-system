import express from 'express';

import messageController from '../controllers/message.controller.js';
import authMiddleware from '../middleware/auth.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';

import messageValidator from '../validators/message.validator.js';

const router = express.Router();

router.use(authMiddleware);

// 1. Inbox
router.get(
  '/inbox',
  validationMiddleware(
    messageValidator.inboxQuerySchema,
    'query',
  ),
  messageController.getInbox,
);

// 2. All conversations / recent threads list
router.get(
  '/conversations',
  messageController.getConversations,
);

// 3. Unread count badge
router.get(
  '/unread-count',
  messageController.getUnreadCount,
);

// 4. Conversation with a specific user
router.get(
  '/conversation/:userId',
  validationMiddleware(
    messageValidator.conversationParamsSchema,
    'params',
  ),
  validationMiddleware(
    messageValidator.messageQuerySchema,
    'query',
  ),
  messageController.getConversation,
);

router.patch(
  '/conversation/:userId/read',
  validationMiddleware(
    messageValidator.conversationParamsSchema,
    'params',
  ),
  messageController.markConversationAsRead,
);

router.post(
  '/conversation/:userId/read',
  validationMiddleware(
    messageValidator.conversationParamsSchema,
    'params',
  ),
  messageController.markConversationAsRead,
);

router.patch(
  '/conversation/:userId/unread',
  validationMiddleware(
    messageValidator.conversationParamsSchema,
    'params',
  ),
  messageController.markConversationAsUnread,
);

router.delete(
  '/conversation/:userId',
  validationMiddleware(
    messageValidator.conversationParamsSchema,
    'params',
  ),
  messageController.deleteConversation,
);

// 5. Send message
router.post(
  '/',
  validationMiddleware(
    messageValidator.sendMessageSchema,
    'body',
  ),
  messageController.sendMessage,
);

router.get(
  '/:messageId/attachment/view-url',
  validationMiddleware(
    messageValidator.messageParamsSchema,
    'params',
  ),
  messageController.getPdfViewUrl,
);

router.get(
  '/:messageId/attachment',
  validationMiddleware(
    messageValidator.messageParamsSchema,
    'params',
  ),
  messageController.getMessageAttachment,
);

// 6. Single message by ID
router.get(
  '/:messageId',
  validationMiddleware(
    messageValidator.messageParamsSchema,
    'params',
  ),
  messageController.getMessageById,
);

// 7. Mark single message as read (PATCH and POST)
router.patch(
  '/:messageId/read',
  validationMiddleware(
    messageValidator.messageParamsSchema,
    'params',
  ),
  messageController.markAsRead,
);

router.post(
  '/:messageId/read',
  validationMiddleware(
    messageValidator.messageParamsSchema,
    'params',
  ),
  messageController.markAsRead,
);

// 8. Delete message (sender only)
router.delete(
  '/:messageId',
  validationMiddleware(
    messageValidator.messageParamsSchema,
    'params',
  ),
  messageController.deleteMessage,
);

export default router;
