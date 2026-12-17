import multer from 'multer';
import platformSettingsService from '../services/platformSettings.service.js';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
]);

const storage = multer.memoryStorage();

const fileFilter = (
  req,
  file,
  callback,
) => {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    const error = new Error(
      'Unsupported file type.',
    );

    error.statusCode = 400;

    callback(error);
    return;
  }

  callback(null, true);
};

const createUpload = (maxFileSize) => multer({
  storage,
  limits: {
    fileSize: maxFileSize,
    files: 1,
  },
  fileFilter,
});

export const uploadSingle = (
  fieldName = 'file',
) => (req, res, next) => {
  platformSettingsService.getMaxUploadSizeBytes()
    .then((maxFileSize) => createUpload(maxFileSize).single(fieldName)(req, res, next))
    .catch(next);
};

export const uploadSingleOrAny = (
  allowedFields = ['file', 'media', 'image', 'document', 'attachment'],
) => {
  const fields = allowedFields.map((name) => ({ name, maxCount: 1 }));

  return (req, res, next) => {
    platformSettingsService.getMaxUploadSizeBytes()
      .then((maxFileSize) => createUpload(maxFileSize).fields(fields)(req, res, (err) => {
        if (err) {
          return next(err);
        }

        if (req.files) {
          for (const field of allowedFields) {
            if (Array.isArray(req.files[field]) && req.files[field].length > 0) {
              req.file = req.files[field][0];
              break;
            }
          }
        }

        next();
      }))
      .catch(next);
  };
};

export default {
  uploadSingle,
  uploadSingleOrAny,
};
