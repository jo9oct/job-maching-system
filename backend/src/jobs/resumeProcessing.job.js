import skillExtractionService from '../ai/skillExtraction.service.js';
import logger from '../utils/logger.js';

const processResumeJob = async (job = {}) => {
  const {
    userId,
    resumeText,
  } = job;

  if (!userId || !resumeText) {
    throw new Error(
      'Resume processing job requires userId and resumeText.',
    );
  }

  try {
    const result =
      await skillExtractionService.extractSkills(
        resumeText,
      );

    logger.info('Resume processing job completed.', {
      userId,
    });

    return {
      userId,
      skills: result,
    };
  } catch (error) {
    logger.error('Resume processing job failed.', {
      userId,
      error: error.message,
    });

    throw error;
  }
};

export {
  processResumeJob,
};