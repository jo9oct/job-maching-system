import advertisementService from '../services/advertisement.service.js';
import logger from '../utils/logger.js';

const processAdvertisementExpiration = async () => {
  return advertisementService.expireAdvertisements();
};

const processCleanupJob = async (job = {}) => {
  const {
    action = 'advertisements',
  } = job;

  try {
    let result;

    switch (action) {
      case 'advertisements':
        result = await processAdvertisementExpiration();
        break;

      default: {
        const error = new Error(
          `Unsupported cleanup job action: ${action}`,
        );

        error.statusCode = 400;

        throw error;
      }
    }

    logger.info('Cleanup job completed.', {
      action,
      result,
    });

    return result;
  } catch (error) {
    logger.error('Cleanup job failed.', {
      action,
      error: error.message,
    });

    throw error;
  }
};

export {
  processAdvertisementExpiration,
  processCleanupJob,
};