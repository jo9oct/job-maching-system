import applicationRepository from '../repositories/application.repository.js';
import mediaService from './media.service.js';
import resumeScreeningAI from '../ai/resumeScreening.service.js';
import aiFeaturesService from './aiFeatures.service.js';
import featureAccessService from './featureAccess.service.js';

const createError = (message, statusCode, code) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (code) error.code = code;
  return error;
};

const screenApplication = async ({ applicationId, employerId } = {}) => {
  const access = await featureAccessService.getAccess(employerId);
  if (access.features.resumeScreening !== true) {
    throw createError(
      'AI resume screening is not available for this plan.',
      403,
      'SUBSCRIPTION_FEATURE_DISABLED',
    );
  }
  await aiFeaturesService.requireFeature('resumeScreening');

  const application = await applicationRepository.findByIdForEmployer(
    applicationId,
    employerId,
  );

  if (!application) {
    throw createError(
      'Application not found or you are not authorized to review it.',
      404,
      'APPLICATION_NOT_FOUND',
    );
  }

  let resumeText = application.resume?.extractedText || application.resume?.text;
  if (!resumeText?.trim() && application.resumeUrl) {
    const applicantId = application.applicant?._id || application.applicant;
    const resumeMedia = await mediaService.getResumeDataForUser({
      userId: applicantId,
      url: application.resumeUrl,
      strict: true,
    });
    if (resumeMedia?.extractedText?.trim()) {
      resumeText = resumeMedia.extractedText;
      await applicationRepository.updateById(application._id, {
        resume: {
          fileName: resumeMedia.originalName,
          originalName: resumeMedia.originalName,
          mimeType: resumeMedia.mimeType,
          size: resumeMedia.bytes,
          text: resumeText,
          extractedText: resumeText,
        },
      });
    }
  }
  if (!resumeText?.trim()) {
    throw createError(
      'This application does not have readable resume text to screen.',
      422,
      'RESUME_TEXT_UNAVAILABLE',
    );
  }

  if (!application.job) {
    throw createError('The application job could not be loaded.', 422);
  }

  const jobId = application.job._id || application.jobId || application.job;
  await featureAccessService.consumeUniqueResourceLimit(
    employerId,
    'resumeScreeningJobs',
    jobId,
  );

  const result = await resumeScreeningAI.screenResumeText({
    resumeText,
    job: application.job,
  });

  await applicationRepository.updateById(application._id, {
    aiScreening: {
      score: result.score,
      summary: result.recommendation,
      matchedSkills: result.matchedSkills,
      missingSkills: result.missingSkills,
      processedAt: new Date(),
    },
  });

  return {
    applicationId: application._id.toString(),
    screening: result,
  };
};

export default {
  screenApplication,
};
