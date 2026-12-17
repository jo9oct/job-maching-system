import {eventEmitter} from './eventEmitter.js';

import {
  APPLICATION_EVENTS,
} from './application.events.js';

import {
  PAYMENT_EVENTS,
} from './payment.events.js';

import {
  NOTIFICATION_EVENTS,
} from './notification.events.js';

import {
  USER_EVENTS,
} from './user.events.js';
import { JOB_EVENTS } from './job.events.js';
import { POST_EVENTS } from './post.events.js';

import notificationService from '../services/notification.service.js';
import notificationRepository from '../repositories/notification.repository.js';
import connectionRepository from '../repositories/connection.repository.js';
import userRepository from '../repositories/user.repository.js';
import jobSeekerProfileRepository from '../repositories/jobSeekerProfile.repository.js';
import recommendationRepository from '../repositories/recommendation.repository.js';
import recommendationService from '../services/recommendation.service.js';
import aiFeaturesService from '../services/aiFeatures.service.js';
import logger from '../utils/logger.js';

const getEntityId = (entity) => {
  if (!entity) return null;
  if (typeof entity === 'string') return entity;
  if (entity._id) return entity._id.toString();
  return entity.toString();
};

const getActiveConnectionRecipients = async (authorId) => {
  const authorUserId = getEntityId(authorId);
  if (!authorUserId) return [];

  const connectionIds =
    await connectionRepository.findAcceptedUserIds(authorUserId);
  return userRepository.findActiveNotificationRecipients(connectionIds);
};

const safeCreateNotification = async (data) => {
  try {
    await notificationService.createNotification(data);
  } catch (error) {
    logger.error('Event notification failed', {
      error: error.message,
      type: data.type,
      userId: data.user,
    });
  }
};

export const registerEventHandlers = () => {
  eventEmitter.removeAllListeners();

  eventEmitter.on(
    APPLICATION_EVENTS.CREATED,
    async (application) => {
      if (!application?.applicant) {
        return;
      }

      await safeCreateNotification({
        user: application.applicant,
        type: 'application_created',
        title: 'Application submitted',
        message:
          'Your job application was submitted successfully.',
        data: {
          applicationId:
            application._id?.toString(),
        },
      });
    }
  );

  eventEmitter.on(
    APPLICATION_EVENTS.STATUS_CHANGED,
    async ({
      application,
      previousStatus,
    }) => {
      if (!application?.applicant) {
        return;
      }

      await safeCreateNotification({
        user: application.applicant,
        type: 'application_status_changed',
        title: 'Application status updated',
        message:
          `Your application status changed from ${previousStatus} to ${application.status}.`,
        data: {
          applicationId:
            application._id?.toString(),
          previousStatus,
          status: application.status,
        },
      });
    }
  );

  eventEmitter.on(
    PAYMENT_EVENTS.SUCCESS,
    async (payment) => {
      if (!payment?.user) {
        return;
      }

      await safeCreateNotification({
        user: payment.user,
        type: 'payment_success',
        title: 'Payment successful',
        message:
          'Your payment has been successfully verified.',
        data: {
          paymentId:
            payment._id?.toString(),
          txRef: payment.txRef,
        },
      });
    }
  );

  eventEmitter.on(
    PAYMENT_EVENTS.FAILED,
    async (payment) => {
      if (!payment?.user) {
        return;
      }

      await safeCreateNotification({
        user: payment.user,
        type: 'payment_failed',
        title: 'Payment failed',
        message:
          'Your payment could not be completed.',
        data: {
          paymentId:
            payment._id?.toString(),
          txRef: payment.txRef,
        },
      });
    }
  );

  eventEmitter.on(
    USER_EVENTS.CREATED,
    async (user) => {
      if (!user?._id) {
        return;
      }

      await safeCreateNotification({
        user: user._id,
        type: 'welcome',
        title: 'Welcome',
        message:
          'Welcome to the professional networking platform.',
      });
    }
  );

  eventEmitter.on(JOB_EVENTS.PUBLISHED, async (job) => {
    if (!job?._id) return;

    try {
      const aiSettings = await aiFeaturesService.getSettings();
      if (aiSettings.autoMatching) {
        const profiles = await jobSeekerProfileRepository.findCandidatesForJob(
          job,
          { limit: 500 },
        );
        const scoredCandidates = recommendationService.scoreCandidatesForJob({
          job,
          candidates: profiles,
        });

        for (const { profile, match } of scoredCandidates) {
          const user = profile.userId;
          const candidateId = getEntityId(user);
          if (
            !candidateId ||
            ['inactive', 'suspended', 'deleted'].includes(user?.status) ||
            (user?.role && !['job_seeker', 'user'].includes(user.role)) ||
            match.score < aiSettings.matchingThreshold ||
            user?.notificationPreferences?.jobRecommendations === false
          ) {
            continue;
          }

          const recommendation =
            await recommendationRepository.upsertJobRecommendation({
              user: candidateId,
              userId: candidateId,
              type: 'job',
              targetId: job._id,
              job: job._id,
              score: match.score,
              reason: match.explanation || '',
              matchedSkills: match.matchedSkills || [],
              missingSkills: match.missingSkills || [],
              metadata: {
                confidence: match.confidence,
                matchingFactors: match.matchingFactors,
                gaps: match.gaps,
              },
              model: 'algorithmic',
              status: 'active',
            });

          if (!recommendation) continue;

          const duplicate = await notificationRepository.existsForUserAndResource({
            userId: candidateId,
            type: 'job_recommendation',
            resourceId: job._id,
          });
          if (duplicate) continue;

          await safeCreateNotification({
            user: candidateId,
            type: 'job_recommendation',
            senderId: getEntityId(job.employerId || job.employer),
            title: `${match.score}% job match`,
            message: `${job.title} matches your profile. Review the match details and job requirements.`,
            resourceType: 'job',
            resourceId: job._id,
            data: {
              jobId: job._id.toString(),
              matchScore: match.score,
            },
          });
        }
      }
    } catch (error) {
      logger.error('Automatic job matching failed', {
        error: error.message,
        jobId: job._id.toString(),
      });
    }

    try {
      const authorId = getEntityId(job.employerId || job.employer);
      const recipients = await getActiveConnectionRecipients(authorId);

      for (const recipient of recipients) {
        if (recipient.notificationPreferences?.jobRecommendations === false) {
          continue;
        }

        const recipientId = recipient._id;
        const duplicate = await notificationRepository.existsForUserAndResource({
          userId: recipientId,
          type: 'job_recommendation',
          resourceId: job._id,
        });

        if (duplicate) continue;

        await safeCreateNotification({
          user: recipientId,
          type: 'job_recommendation',
          senderId: authorId,
          title: 'New job from your connection',
          message: `${job.title} was posted by someone in your connections.`,
          resourceType: 'job',
          resourceId: job._id,
          data: {
            jobId: job._id.toString(),
          },
        });
      }
    } catch (error) {
      logger.error('Job recommendation notifications failed', {
        error: error.message,
        jobId: job._id.toString(),
      });
    }
  });

  eventEmitter.on(POST_EVENTS.PUBLISHED, async (post) => {
    if (!post?._id || post.visibility === 'private') return;

    try {
      const authorId = getEntityId(post.authorId || post.author);
      const recipients = await getActiveConnectionRecipients(authorId);

      for (const recipient of recipients) {
        const duplicate = await notificationRepository.existsForUserAndResource({
          userId: recipient._id,
          type: 'new_post',
          resourceId: post._id,
        });

        if (duplicate) continue;

        await safeCreateNotification({
          user: recipient._id,
          type: 'new_post',
          senderId: authorId,
          title: 'New post from your connection',
          message: 'Someone in your connections shared a post.',
          resourceType: 'post',
          resourceId: post._id,
          data: {
            postId: post._id.toString(),
          },
        });
      }
    } catch (error) {
      logger.error('Post connection notifications failed', {
        error: error.message,
        postId: post._id.toString(),
      });
    }
  });

  logger.info('Application event handlers registered');
};

export default {
  registerEventHandlers,
};