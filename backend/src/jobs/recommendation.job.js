import recommendationService from '../services/recommendation.service.js';
import logger from '../utils/logger.js';

const processRecommendationJob = async (job = {}) => {
  const {
    userId,
    options = {},
  } = job;

  if (!userId) {
    throw new Error(
      'Recommendation job requires userId.',
    );
  }

  try {
    const result =
      await recommendationService.generateRecommendations(
        userId,
        { ...options, automatic: true },
      );

    logger.info('Recommendation job completed.', {
      userId,
    });

    return result;
  } catch (error) {
    logger.error('Recommendation job failed.', {
      userId,
      error: error.message,
    });

    throw error;
  }
};

export {
  processRecommendationJob,
};