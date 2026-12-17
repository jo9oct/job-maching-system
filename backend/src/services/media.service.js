import mediaRepository from '../repositories/media.repository.js';
import cloudinaryProvider from '../providers/cloudinary.provider.js';
import env from '../config/env.js';
import logger from '../utils/logger.js';
import resumeTextExtractionService from './resumeTextExtraction.service.js';
import {
  getPagination,
  buildPaginationMeta,
} from '../utils/pagination.js';

const createError = (
  message,
  statusCode = 400,
) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.isOperational = true;
  return error;
};

const getResourceType = (
  mimeType,
) => {
  if (mimeType.startsWith('image/')) {
    return 'image';
  }

  if (mimeType.startsWith('video/')) {
    return 'video';
  }

  if (mimeType === 'application/pdf') {
    return 'image';
  }

  return 'raw';
};

const extractResumeText = async (file) => {
  try {
    return await resumeTextExtractionService.extractResumeText({
      buffer: file.buffer,
      mimeType: file.mimetype,
      filename: file.originalname,
    });
  } catch (error) {
    logger.warn('Resume text extraction failed during media upload.', {
      error: error.message,
    });
    return { text: '', status: 'failed' };
  }
};

const uploadMedia = async ({
  userId,
  file,
  folder = 'professional-network/media',
}) => {
  if (!file) {
    throw createError(
      'A file is required.',
      400,
    );
  }

  const resourceType =
    getResourceType(file.mimetype);

  const { text: extractedText, status: textExtractionStatus } =
    await extractResumeText(file);

  const uploaded =
    await cloudinaryProvider.uploadBuffer(
      file.buffer,
      {
        folder,
        resourceType,
        mimeType: file.mimetype,
      },
    );

  try {
    return await mediaRepository.create({
      user: userId,
      publicId: uploaded.public_id,
      url: uploaded.secure_url,
      resourceType,
      format: uploaded.format,
      mimeType: file.mimetype,
      originalName: file.originalname,
      extractedText,
      textExtractionStatus,
      bytes: uploaded.bytes,
      width: uploaded.width,
      height: uploaded.height,
      duration: uploaded.duration,
    });
  } catch (error) {
    try {
      await cloudinaryProvider.deleteResource(
        uploaded.public_id,
        {
          resourceType,
        },
      );
    } catch {
      // Database failure must not hide the original error.
    }

    throw error;
  }
};

const getMedia = async ({
  mediaId,
  userId,
}) => {
  const media =
    await mediaRepository.findByIdForUser(
      mediaId,
      userId,
    );

  if (!media) {
    throw createError(
      'Media not found.',
      404,
    );
  }

  return media;
};

const getResumeDataForUser = async ({
  userId,
  url,
  strict = false,
}) => {
  const media = await mediaRepository.findByUrlForUser(url, userId);
  if (!media) return null;
  if (media.extractedText?.trim()) return media;

  try {
    const extracted = await resumeTextExtractionService.extractResumeTextFromCloudinary({
      url: media.url,
      cloudName: env.cloudinary.cloudName,
      mimeType: media.mimeType,
      filename: media.originalName,
    });
    return await mediaRepository.updateByIdForUser(media._id, userId, {
      extractedText: extracted.text,
      textExtractionStatus: extracted.status,
    });
  } catch (error) {
    logger.warn('Could not extract text from the applicant resume asset.', {
      mediaId: media._id.toString(),
      error: error.message,
    });
    if (strict) {
      const extractionError = new Error(
        'We could not read this resume. Upload a readable PDF, DOC, or DOCX file and try again.',
      );
      extractionError.statusCode = 422;
      extractionError.code = 'RESUME_TEXT_EXTRACTION_FAILED';
      throw extractionError;
    }
    return media;
  }
};

const getMyMedia = async ({
  userId,
  page = 1,
  limit = 20,
  type,
}) => {
  const pagination = getPagination(page, limit);

  const [media, total] = await Promise.all([
    mediaRepository.findByUser(
      userId,
      {
        skip: pagination.skip,
        limit: pagination.limit,
        type,
      },
    ),
    mediaRepository.countByUser(userId, { type }),
  ]);

  return {
    media,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total,
    }),
  };
};

const updateMedia = async ({
  mediaId,
  userId,
  originalName,
}) => {
  const media = await mediaRepository.updateByIdForUser(
    mediaId,
    userId,
    { originalName: originalName.trim() },
  );
  if (!media) {
    throw createError('Media not found.', 404);
  }
  return media;
};

const replaceMedia = async ({
  mediaId,
  userId,
  file,
  originalName,
}) => {
  if (!file) {
    throw createError('A replacement file is required.', 400);
  }

  const existing = await mediaRepository.findByIdForUser(mediaId, userId);
  if (!existing) {
    throw createError('Media not found.', 404);
  }

  const resourceType = getResourceType(file.mimetype);
  const { text: extractedText, status: textExtractionStatus } =
    await extractResumeText(file);
  const uploaded = await cloudinaryProvider.uploadBuffer(file.buffer, {
    folder: 'professional-network/media',
    resourceType,
    mimeType: file.mimetype,
  });
  const updateData = {
    publicId: uploaded.public_id,
    url: uploaded.secure_url,
    resourceType,
    format: uploaded.format,
    mimeType: file.mimetype,
    originalName: (originalName || file.originalname).trim(),
    extractedText,
    textExtractionStatus,
    bytes: uploaded.bytes,
    width: uploaded.width,
    height: uploaded.height,
    duration: uploaded.duration,
  };

  let updated;
  try {
    updated = await mediaRepository.updateByIdForUser(
      mediaId,
      userId,
      updateData,
    );
    if (!updated) {
      throw createError('Media not found.', 404);
    }
  } catch (error) {
    try {
      await cloudinaryProvider.deleteResource(uploaded.public_id, { resourceType });
    } catch (cleanupError) {
      logger.warn('Failed to clean up replacement media after database update failure.', {
        mediaId,
        error: cleanupError.message,
      });
    }
    throw error;
  }

  try {
    await cloudinaryProvider.deleteResource(existing.publicId, {
      resourceType: existing.resourceType,
    });
  } catch (error) {
    logger.warn('Replaced media asset could not be removed from cloud storage.', {
      mediaId,
      error: error.message,
    });
  }

  return updated;
};

const deleteMedia = async ({
  mediaId,
  userId,
}) => {
  const media =
    await mediaRepository.findByIdForUser(
      mediaId,
      userId,
    );

  if (!media) {
    throw createError(
      'Media not found.',
      404,
    );
  }

  try {
    await cloudinaryProvider.deleteResource(
      media.publicId,
      {
        resourceType: media.resourceType,
      },
    );
  } catch {
    // Cloudinary resource deletion failure should not block database cleanup
  }

  return mediaRepository.deleteById(
    mediaId,
    userId,
  );
};

export default {
  uploadMedia,
  getMedia,
  getResumeDataForUser,
  getMyMedia,
  updateMedia,
  replaceMedia,
  deleteMedia,
};
