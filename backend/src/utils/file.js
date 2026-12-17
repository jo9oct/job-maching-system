import path from 'node:path';

export const getFileExtension = (filename = '') => {
  if (typeof filename !== 'string' || filename.length === 0) {
    return '';
  }

  return path.extname(filename).replace('.', '').toLowerCase();
};

export const getSafeFilename = (filename = '') => {
  if (typeof filename !== 'string') {
    return '';
  }

  const extension = getFileExtension(filename);
  const basename = path
    .basename(filename, path.extname(filename))
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (!basename) {
    return extension ? `file.${extension}` : 'file';
  }

  return extension ? `${basename}.${extension}` : basename;
};

export const isAllowedMimeType = (
  mimeType,
  allowedMimeTypes = [],
) => {
  if (
    typeof mimeType !== 'string' ||
    !Array.isArray(allowedMimeTypes)
  ) {
    return false;
  }

  return allowedMimeTypes.includes(mimeType.toLowerCase());
};

export const isFileSizeAllowed = (size, maxBytes) => {
  return (
    Number.isFinite(size) &&
    Number.isFinite(maxBytes) &&
    size >= 0 &&
    size <= maxBytes
  );
};

export default {
  getFileExtension,
  getSafeFilename,
  isAllowedMimeType,
  isFileSizeAllowed,
};