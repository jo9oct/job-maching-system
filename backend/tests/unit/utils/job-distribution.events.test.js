import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockNotificationService = {
  createNotification: jest.fn(),
};

const mockNotificationRepository = {
  existsForUserAndResource: jest.fn(),
};

const mockConnectionRepository = {
  findAcceptedUserIds: jest.fn(),
};

const mockUserRepository = {
  findActiveNotificationRecipients: jest.fn(),
};

const mockJobSeekerProfileRepository = {
  findCandidatesForJob: jest.fn(),
};

const mockRecommendationRepository = {
  upsertJobRecommendation: jest.fn(),
};

const mockRecommendationService = {
  scoreCandidatesForJob: jest.fn(),
};

const mockAIFeaturesService = {
  getSettings: jest.fn(),
};

jest.unstable_mockModule('../../../src/services/notification.service.js', () => ({
  default: mockNotificationService,
}));

jest.unstable_mockModule('../../../src/repositories/notification.repository.js', () => ({
  default: mockNotificationRepository,
}));

jest.unstable_mockModule('../../../src/repositories/connection.repository.js', () => ({
  default: mockConnectionRepository,
}));

jest.unstable_mockModule('../../../src/repositories/user.repository.js', () => ({
  default: mockUserRepository,
}));

jest.unstable_mockModule('../../../src/repositories/jobSeekerProfile.repository.js', () => ({
  default: mockJobSeekerProfileRepository,
}));

jest.unstable_mockModule('../../../src/repositories/recommendation.repository.js', () => ({
  default: mockRecommendationRepository,
}));

jest.unstable_mockModule('../../../src/services/recommendation.service.js', () => ({
  default: mockRecommendationService,
}));

jest.unstable_mockModule('../../../src/services/aiFeatures.service.js', () => ({
  default: mockAIFeaturesService,
}));

const { eventEmitter } = await import('../../../src/events/eventEmitter.js');
const { JOB_EVENTS } = await import('../../../src/events/job.events.js');
const { POST_EVENTS } = await import('../../../src/events/post.events.js');
const { registerEventHandlers } = await import('../../../src/events/index.js');

describe('job distribution notifications', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNotificationService.createNotification.mockResolvedValue({});
    mockNotificationRepository.existsForUserAndResource.mockResolvedValue(false);
    mockConnectionRepository.findAcceptedUserIds.mockResolvedValue([]);
    mockUserRepository.findActiveNotificationRecipients.mockResolvedValue([]);
    mockJobSeekerProfileRepository.findCandidatesForJob.mockResolvedValue([]);
    mockRecommendationRepository.upsertJobRecommendation.mockResolvedValue({});
    mockRecommendationService.scoreCandidatesForJob.mockReturnValue([]);
    mockAIFeaturesService.getSettings.mockResolvedValue({
      autoMatching: false,
      matchingThreshold: 80,
    });
    eventEmitter.removeAllListeners();
    registerEventHandlers();
  });

  test('notifies active, opted-in connections about a newly published job', async () => {
    const activeCandidate = {
      _id: '507f1f77bcf86cd799439011',
      notificationPreferences: { jobRecommendations: true },
    };
    const optedOutCandidate = {
      _id: '507f1f77bcf86cd799439022',
      notificationPreferences: { jobRecommendations: false },
    };
    const job = {
      _id: '507f1f77bcf86cd799439044',
      employerId: '507f1f77bcf86cd799439055',
      title: 'React Developer',
    };
    mockConnectionRepository.findAcceptedUserIds.mockResolvedValue([
      activeCandidate._id,
      optedOutCandidate._id,
    ]);
    mockUserRepository.findActiveNotificationRecipients.mockResolvedValue([
      activeCandidate,
      optedOutCandidate,
    ]);

    const handler = eventEmitter.listeners(JOB_EVENTS.PUBLISHED)[0];
    await handler(job);

    expect(mockUserRepository.findActiveNotificationRecipients).toHaveBeenCalledWith([
      activeCandidate._id,
      optedOutCandidate._id,
    ]);
    expect(mockNotificationService.createNotification).toHaveBeenCalledTimes(1);
    expect(mockNotificationService.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        user: activeCandidate._id,
        type: 'job_recommendation',
        resourceId: job._id,
      }),
    );
  });

  test('does not send a duplicate notification for the same job', async () => {
    const connection = {
      _id: '507f1f77bcf86cd799439011',
      notificationPreferences: { jobRecommendations: true },
    };
    mockConnectionRepository.findAcceptedUserIds.mockResolvedValue([connection._id]);
    mockUserRepository.findActiveNotificationRecipients.mockResolvedValue([connection]);
    mockNotificationRepository.existsForUserAndResource.mockResolvedValue(true);

    const handler = eventEmitter.listeners(JOB_EVENTS.PUBLISHED)[0];
    await handler({
      _id: '507f1f77bcf86cd799439044',
      employerId: '507f1f77bcf86cd799439055',
      title: 'React Developer',
    });

    expect(mockNotificationService.createNotification).not.toHaveBeenCalled();
  });

  test('scores and notifies eligible candidates above the configured threshold', async () => {
    const candidateId = '507f1f77bcf86cd799439011';
    const job = {
      _id: '507f1f77bcf86cd799439044',
      employerId: '507f1f77bcf86cd799439055',
      title: 'React Developer',
    };
    const profile = {
      userId: {
        _id: candidateId,
        role: 'job_seeker',
        status: 'active',
      },
    };
    mockAIFeaturesService.getSettings.mockResolvedValue({
      autoMatching: true,
      matchingThreshold: 80,
    });
    mockJobSeekerProfileRepository.findCandidatesForJob.mockResolvedValue([profile]);
    mockRecommendationService.scoreCandidatesForJob.mockReturnValue([{
      profile,
      match: {
        score: 91,
        explanation: 'Strong skills match.',
        matchedSkills: ['React'],
        missingSkills: [],
        confidence: 90,
        matchingFactors: ['React'],
        gaps: [],
      },
    }]);

    const handler = eventEmitter.listeners(JOB_EVENTS.PUBLISHED)[0];
    await handler(job);

    expect(mockRecommendationRepository.upsertJobRecommendation).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: candidateId,
        targetId: job._id,
        score: 91,
      }),
    );
    expect(mockNotificationService.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        user: candidateId,
        title: '91% job match',
        data: expect.objectContaining({ matchScore: 91 }),
      }),
    );
  });

  test('does not run automatic candidate matching when the control is off', async () => {
    const handler = eventEmitter.listeners(JOB_EVENTS.PUBLISHED)[0];
    await handler({
      _id: '507f1f77bcf86cd799439044',
      employerId: '507f1f77bcf86cd799439055',
      title: 'React Developer',
    });

    expect(mockJobSeekerProfileRepository.findCandidatesForJob).not.toHaveBeenCalled();
    expect(mockRecommendationRepository.upsertJobRecommendation).not.toHaveBeenCalled();
  });

  test('does not save or notify automatic matches below the configured threshold', async () => {
    const profile = {
      userId: {
        _id: '507f1f77bcf86cd799439011',
        role: 'job_seeker',
        status: 'active',
      },
    };
    mockAIFeaturesService.getSettings.mockResolvedValue({
      autoMatching: true,
      matchingThreshold: 80,
    });
    mockJobSeekerProfileRepository.findCandidatesForJob.mockResolvedValue([profile]);
    mockRecommendationService.scoreCandidatesForJob.mockReturnValue([{
      profile,
      match: { score: 79 },
    }]);

    const handler = eventEmitter.listeners(JOB_EVENTS.PUBLISHED)[0];
    await handler({
      _id: '507f1f77bcf86cd799439044',
      employerId: '507f1f77bcf86cd799439055',
      title: 'React Developer',
    });

    expect(mockRecommendationRepository.upsertJobRecommendation).not.toHaveBeenCalled();
    expect(mockNotificationService.createNotification).not.toHaveBeenCalled();
  });

  test('lowering the threshold allows a previously ineligible match to be saved', async () => {
    const profile = {
      userId: {
        _id: '507f1f77bcf86cd799439011',
        role: 'job_seeker',
        status: 'active',
      },
    };
    mockAIFeaturesService.getSettings.mockResolvedValue({
      autoMatching: true,
      matchingThreshold: 70,
    });
    mockJobSeekerProfileRepository.findCandidatesForJob.mockResolvedValue([profile]);
    mockRecommendationService.scoreCandidatesForJob.mockReturnValue([{
      profile,
      match: { score: 79 },
    }]);

    const handler = eventEmitter.listeners(JOB_EVENTS.PUBLISHED)[0];
    await handler({
      _id: '507f1f77bcf86cd799439044',
      employerId: '507f1f77bcf86cd799439055',
      title: 'React Developer',
    });

    expect(mockRecommendationRepository.upsertJobRecommendation).toHaveBeenCalledWith(
      expect.objectContaining({ score: 79 }),
    );
  });

  test('notifies only accepted connections about a new post', async () => {
    const connection = { _id: '507f1f77bcf86cd799439011' };
    mockConnectionRepository.findAcceptedUserIds.mockResolvedValue([connection._id]);
    mockUserRepository.findActiveNotificationRecipients.mockResolvedValue([connection]);

    const handler = eventEmitter.listeners(POST_EVENTS.PUBLISHED)[0];
    await handler({
      _id: '507f1f77bcf86cd799439044',
      authorId: '507f1f77bcf86cd799439055',
      visibility: 'connections',
    });

    expect(mockNotificationService.createNotification).toHaveBeenCalledTimes(1);
    expect(mockNotificationService.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        user: connection._id,
        type: 'new_post',
        resourceType: 'post',
        resourceId: '507f1f77bcf86cd799439044',
      }),
    );
  });

  test('does not notify connections about private posts', async () => {
    const handler = eventEmitter.listeners(POST_EVENTS.PUBLISHED)[0];
    await handler({
      _id: '507f1f77bcf86cd799439044',
      authorId: '507f1f77bcf86cd799439055',
      visibility: 'private',
    });

    expect(mockConnectionRepository.findAcceptedUserIds).not.toHaveBeenCalled();
    expect(mockNotificationService.createNotification).not.toHaveBeenCalled();
  });
});
