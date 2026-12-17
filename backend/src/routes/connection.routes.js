import express from 'express';

import connectionController from '../controllers/connection.controller.js';
import authMiddleware from '../middleware/auth.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';

import connectionValidator from '../validators/connection.validator.js';

const router = express.Router();

router.use(authMiddleware);

// 1. Get my connections (with pagination, status, and type=sent|received|all filter)
router.get(
  '/',
  validationMiddleware(
    connectionValidator.connectionQuerySchema,
    'query',
  ),
  connectionController.getMyConnections,
);

router.get(
  '/recommendations',
  validationMiddleware(
    connectionValidator.recommendationQuerySchema,
    'query',
  ),
  connectionController.getRecommendations,
);

router.post(
  '/recommendations/:userId/dismiss',
  validationMiddleware(
    connectionValidator.userParamsSchema,
    'params',
  ),
  connectionController.dismissRecommendation,
);

// 2. Send connection request via POST body { recipientId }
router.post(
  '/',
  validationMiddleware(
    connectionValidator.sendRequestSchema,
    'body',
  ),
  connectionController.sendRequest,
);

// 3. Check connection status with a specific user :userId
router.get(
  '/status/:userId',
  validationMiddleware(
    connectionValidator.userParamsSchema,
    'params',
  ),
  connectionController.getConnectionStatus,
);

// 5. Get a specific connection by connectionId
router.get(
  '/:connectionId',
  validationMiddleware(
    connectionValidator.connectionParamsSchema,
    'params',
  ),
  connectionController.getConnection,
);

// 6. Accept a pending connection request (supports PATCH and POST)
router.patch(
  '/:connectionId/accept',
  validationMiddleware(
    connectionValidator.connectionParamsSchema,
    'params',
  ),
  connectionController.acceptRequest,
);

router.post(
  '/:connectionId/accept',
  validationMiddleware(
    connectionValidator.connectionParamsSchema,
    'params',
  ),
  connectionController.acceptRequest,
);

// 7. Reject a pending connection request (supports PATCH and POST)
router.patch(
  '/:connectionId/reject',
  validationMiddleware(
    connectionValidator.connectionParamsSchema,
    'params',
  ),
  connectionController.rejectRequest,
);

router.post(
  '/:connectionId/reject',
  validationMiddleware(
    connectionValidator.connectionParamsSchema,
    'params',
  ),
  connectionController.rejectRequest,
);

// 8. Cancel a pending connection request (supports PATCH and POST)
router.patch(
  '/:connectionId/cancel',
  validationMiddleware(
    connectionValidator.connectionParamsSchema,
    'params',
  ),
  connectionController.cancelRequest,
);

router.post(
  '/:connectionId/cancel',
  validationMiddleware(
    connectionValidator.connectionParamsSchema,
    'params',
  ),
  connectionController.cancelRequest,
);

// 9. Remove connection or delete request
router.delete(
  '/:connectionId',
  validationMiddleware(
    connectionValidator.connectionParamsSchema,
    'params',
  ),
  connectionController.removeConnection,
);

export default router;
