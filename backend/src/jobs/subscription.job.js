import subscriptionService from '../services/subscription.service.js';
import logger from '../utils/logger.js';

const processSubscriptionExpiration = async () => {
  try {
    const result =
      await subscriptionService.expireSubscriptions();

    logger.info(
      'Subscription expiration job completed.',
      {
        result,
      },
    );

    return result;
  } catch (error) {
    logger.error(
      'Subscription expiration job failed.',
      {
        error: error.message,
      },
    );

    throw error;
  }
};

const processSubscriptionJob = async (job = {}) => {
  const {
    action = 'expire',
  } = job;

  switch (action) {
    case 'expire':
      return processSubscriptionExpiration();

    default: {
      const error = new Error(
        `Unsupported subscription job action: ${action}`,
      );

      error.statusCode = 400;

      throw error;
    }
  }
};

export {
  processSubscriptionExpiration,
  processSubscriptionJob,
};