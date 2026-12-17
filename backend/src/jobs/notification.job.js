import notificationService from '../services/notification.service.js';
import logger from '../utils/logger.js';

const processNotificationJob = async (jobData) => {
  if (!jobData) {
    throw new Error(
      'Notification job data is required.'
    );
  }

  const notification =
    await notificationService.createNotification(
      jobData
    );

  logger.info('Notification job processed', {
    notificationId: notification?._id?.toString(),
    userId: jobData.user?.toString(),
    type: jobData.type,
  });

  return notification;
};

export default {
  processNotificationJob,
};