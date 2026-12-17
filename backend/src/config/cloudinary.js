import { v2 as cloudinary } from 'cloudinary';
import env from './env.js';

const isConfigured = Boolean(
  env.cloudinary.cloudName &&
    env.cloudinary.apiKey &&
    env.cloudinary.apiSecret,
);

if (isConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
}

const getCloudinaryConfig = () =>
  Object.freeze({
    configured: isConfigured,
    cloudName: env.cloudinary.cloudName,
    folder: env.cloudinary.folder,
  });

export { cloudinary, getCloudinaryConfig, isConfigured };

export default cloudinary;