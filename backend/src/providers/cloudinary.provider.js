import { v2 as cloudinary } from 'cloudinary';

import env from '../config/env.js';

if (
  env.cloudinary.cloudName &&
  env.cloudinary.apiKey &&
  env.cloudinary.apiSecret
) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
}

const uploadBuffer = (
  buffer,
  {
    folder,
    publicId,
    resourceType = 'auto',
    mimeType,
  } = {},
) =>
  new Promise((resolve, reject) => {
    const options = {
      resource_type: resourceType,
      folder: folder || env.cloudinary.folder,
    };

    if (publicId) {
      options.public_id = publicId;
    }

    const uploadStream =
      cloudinary.uploader.upload_stream(
        options,
        (error, result) => {
          if (error) {
            reject(error);
            return;
          }

          resolve(result);
        },
      );

    uploadStream.end(buffer);
  });

const uploadFile = async (
  filePath,
  options = {},
) =>
  cloudinary.uploader.upload(
    filePath,
    {
      resource_type:
        options.resourceType || 'auto',
      folder: options.folder || env.cloudinary.folder,
      public_id: options.publicId,
    },
  );

const deleteResource = async (
  publicId,
  {
    resourceType = 'image',
  } = {},
) =>
  cloudinary.uploader.destroy(
    publicId,
    {
      resource_type: resourceType,
    },
  );

const deleteResources = async (
  publicIds,
  {
    resourceType = 'image',
  } = {},
) => {
  if (!Array.isArray(publicIds) || !publicIds.length) {
    return {
      deleted: {},
    };
  }

  return cloudinary.api.delete_resources(
    publicIds,
    {
      resource_type: resourceType,
    },
  );
};

const getResource = async (
  publicId,
  {
    resourceType = 'image',
  } = {},
) =>
  cloudinary.api.resource(
    publicId,
    {
      resource_type: resourceType,
    },
  );

const generateUrl = (
  publicId,
  options = {},
) =>
  cloudinary.url(
    publicId,
    {
      secure: true,
      resource_type:
        options.resourceType || 'image',
      type: options.type || 'upload',
      transformation:
        options.transformation,
    },
  );

export default {
  uploadBuffer,
  uploadFile,
  deleteResource,
  deleteResources,
  getResource,
  generateUrl,
};
