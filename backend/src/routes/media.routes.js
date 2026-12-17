import express from 'express';

import mediaController from '../controllers/media.controller.js';
import authMiddleware from '../middleware/auth.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';
import uploadMiddleware from '../middleware/upload.middleware.js';

import mediaValidator from '../validators/media.validator.js';

const router = express.Router();

router.use(authMiddleware);

// Get user media gallery with pagination & type filter
router.get(
  '/',
  validationMiddleware(
    mediaValidator.mediaQuerySchema,
    'query',
  ),
  mediaController.getMyMedia,
);

// Upload media file (multipart/form-data)
router.post(
  '/',
  uploadMiddleware.uploadSingleOrAny(),
  mediaController.uploadMedia,
);

router.post(
  '/upload',
  uploadMiddleware.uploadSingleOrAny(),
  mediaController.uploadMedia,
);

router.patch(
  '/:mediaId',
  validationMiddleware(
    mediaValidator.mediaParamsSchema,
    'params',
  ),
  validationMiddleware(
    mediaValidator.updateMediaSchema,
    'body',
  ),
  mediaController.updateMedia,
);

router.put(
  '/:mediaId',
  uploadMiddleware.uploadSingleOrAny(),
  validationMiddleware(
    mediaValidator.mediaParamsSchema,
    'params',
  ),
  validationMiddleware(
    mediaValidator.updateMediaSchema,
    'body',
  ),
  mediaController.replaceMedia,
);

// Get specific media item details
router.get(
  '/:mediaId',
  validationMiddleware(
    mediaValidator.mediaParamsSchema,
    'params',
  ),
  mediaController.getMedia,
);

// Delete a media item
router.delete(
  '/:mediaId',
  validationMiddleware(
    mediaValidator.mediaParamsSchema,
    'params',
  ),
  mediaController.deleteMedia,
);

export default router;
