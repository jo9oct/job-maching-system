import emailJob from './email.job.js';
import notificationJob from './notification.job.js';
import recommendationJob from './recommendation.job.js';
import resumeProcessingJob from './resumeProcessing.job.js';
import subscriptionJob from './subscription.job.js';
import cleanupJob from './cleanup.job.js';

export const jobs = {
  email: emailJob,
  notification: notificationJob,
  recommendation: recommendationJob,
  resumeProcessing: resumeProcessingJob,
  subscription: subscriptionJob,
  cleanup: cleanupJob,
};

export const registerJobs = () => {
  return jobs;
};

export default jobs;