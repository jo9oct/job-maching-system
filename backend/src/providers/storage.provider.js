import cloudinaryProvider from './cloudinary.provider.js';

/**
 * Storage Provider
 * Provides unified interface for file storage operations, delegating to Cloudinary
 */
export const uploadBuffer = async (buffer, options = {}) => {
  return cloudinaryProvider.uploadBuffer(buffer, options);
};

export const uploadFile = async (filePath, options = {}) => {
  return cloudinaryProvider.uploadFile(filePath, options);
};

export const deleteResource = async (publicId, options = {}) => {
  return cloudinaryProvider.deleteResource(publicId, options);
};

export const deleteResources = async (publicIds, options = {}) => {
  return cloudinaryProvider.deleteResources(publicIds, options);
};

export const getResource = async (publicId, options = {}) => {
  return cloudinaryProvider.getResource(publicId, options);
};

export const generateUrl = (publicId, options = {}) => {
  return cloudinaryProvider.generateUrl(publicId, options);
};

export default {
  uploadBuffer,
  uploadFile,
  deleteResource,
  deleteResources,
  getResource,
  generateUrl,
};
