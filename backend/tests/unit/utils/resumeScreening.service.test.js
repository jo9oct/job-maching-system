import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockApplicationRepository = {
  findByIdForEmployer: jest.fn(),
  updateById: jest.fn(),
};

const mockMediaRepository = {
  findByUrlForUser: jest.fn(),
  updateByIdForUser: jest.fn(),
};

const mockResumeScreeningAI = {
  screenResumeText: jest.fn(),
};

const mockAIFeaturesService = {
  requireFeature: jest.fn(),
};

const mockFeatureAccessService = {
  getAccess: jest.fn(),
  consumeUniqueResourceLimit: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/repositories/application.repository.js',
  () => ({ default: mockApplicationRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/media.repository.js',
  () => ({ default: mockMediaRepository }),
);

jest.unstable_mockModule(
  '../../../src/ai/resumeScreening.service.js',
  () => ({ default: mockResumeScreeningAI }),
);

jest.unstable_mockModule(
  '../../../src/services/aiFeatures.service.js',
  () => ({ default: mockAIFeaturesService }),
);

jest.unstable_mockModule(
  '../../../src/services/featureAccess.service.js',
  () => ({ default: mockFeatureAccessService }),
);

const { default: resumeScreeningService } = await import(
  '../../../src/services/resumeScreening.service.js'
);

describe('application resume screening', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAIFeaturesService.requireFeature.mockResolvedValue({});
    mockFeatureAccessService.getAccess.mockResolvedValue({
      plan: 'free',
      features: { resumeScreening: true },
    });
    mockFeatureAccessService.consumeUniqueResourceLimit.mockResolvedValue({
      used: 1,
      limit: 1,
      remaining: 0,
    });
    mockApplicationRepository.findByIdForEmployer.mockResolvedValue({
      _id: '507f1f77bcf86cd799439077',
      resume: { extractedText: 'React and Node.js experience.' },
      job: {
        _id: '507f1f77bcf86cd799439088',
        title: 'Software Engineer',
        skills: ['React', 'Node.js'],
      },
    });
    mockResumeScreeningAI.screenResumeText.mockResolvedValue({
      score: 88,
      confidence: 90,
      matchedSkills: ['React'],
      missingSkills: ['Node.js'],
      relevantExperience: [],
      strengths: [],
      gaps: [],
      evidence: [],
      recommendation: 'Relevant experience is supported by the resume.',
    });
    mockApplicationRepository.updateById.mockResolvedValue({});
  });

  test('checks employer ownership, screens readable resume text, and persists the summary', async () => {
    const applicationId = '507f1f77bcf86cd799439077';
    const employerId = '507f1f77bcf86cd799439022';

    const result = await resumeScreeningService.screenApplication({
      applicationId,
      employerId,
    });

    expect(mockApplicationRepository.findByIdForEmployer).toHaveBeenCalledWith(
      applicationId,
      employerId,
    );
    expect(mockFeatureAccessService.consumeUniqueResourceLimit).toHaveBeenCalledWith(
      employerId,
      'resumeScreeningJobs',
      '507f1f77bcf86cd799439088',
    );
    expect(mockResumeScreeningAI.screenResumeText).toHaveBeenCalledWith({
      resumeText: 'React and Node.js experience.',
      job: {
        _id: '507f1f77bcf86cd799439088',
        title: 'Software Engineer',
        skills: ['React', 'Node.js'],
      },
    });
    expect(mockApplicationRepository.updateById).toHaveBeenCalledWith(
      applicationId,
      expect.objectContaining({
        aiScreening: expect.objectContaining({
          score: 88,
          summary: 'Relevant experience is supported by the resume.',
          matchedSkills: ['React'],
        }),
      }),
    );
    expect(result.screening.score).toBe(88);
  });

  test('returns a clear validation error when the application has no extracted resume text', async () => {
    mockApplicationRepository.findByIdForEmployer.mockResolvedValue({
      _id: '507f1f77bcf86cd799439077',
      resume: {},
      job: { _id: '507f1f77bcf86cd799439088', title: 'Software Engineer' },
    });

    await expect(
      resumeScreeningService.screenApplication({
        applicationId: '507f1f77bcf86cd799439077',
        employerId: '507f1f77bcf86cd799439022',
      }),
    ).rejects.toMatchObject({
      statusCode: 422,
      code: 'RESUME_TEXT_UNAVAILABLE',
    });
    expect(mockResumeScreeningAI.screenResumeText).not.toHaveBeenCalled();
  });

  test('respects plan-level screening availability before reading applications', async () => {
    mockFeatureAccessService.getAccess.mockResolvedValue({
      plan: 'free',
      features: { resumeScreening: false },
    });

    await expect(
      resumeScreeningService.screenApplication({
        applicationId: '507f1f77bcf86cd799439077',
        employerId: '507f1f77bcf86cd799439022',
      }),
    ).rejects.toMatchObject({
      statusCode: 403,
      code: 'SUBSCRIPTION_FEATURE_DISABLED',
    });
    expect(mockAIFeaturesService.requireFeature).not.toHaveBeenCalled();
    expect(mockApplicationRepository.findByIdForEmployer).not.toHaveBeenCalled();
  });

  test('recovers and saves extracted text for an existing application resume', async () => {
    mockApplicationRepository.findByIdForEmployer.mockResolvedValue({
      _id: '507f1f77bcf86cd799439077',
      applicant: { _id: '507f1f77bcf86cd799439011' },
      resumeUrl: 'https://res.cloudinary.com/demo/raw/upload/resume.docx',
      resume: {},
      job: {
        _id: '507f1f77bcf86cd799439088',
        title: 'Software Engineer',
        skills: ['React', 'Node.js'],
      },
    });
    mockMediaRepository.findByUrlForUser.mockResolvedValue({
      _id: '507f1f77bcf86cd799439099',
      originalName: 'resume.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      bytes: 1024,
      extractedText: 'React and Node.js experience.',
    });

    await resumeScreeningService.screenApplication({
      applicationId: '507f1f77bcf86cd799439077',
      employerId: '507f1f77bcf86cd799439022',
    });

    expect(mockMediaRepository.findByUrlForUser).toHaveBeenCalledWith(
      'https://res.cloudinary.com/demo/raw/upload/resume.docx',
      '507f1f77bcf86cd799439011',
    );
    expect(mockApplicationRepository.updateById).toHaveBeenCalledWith(
      '507f1f77bcf86cd799439077',
      expect.objectContaining({
        resume: expect.objectContaining({
          extractedText: 'React and Node.js experience.',
        }),
      }),
    );
    expect(mockResumeScreeningAI.screenResumeText).toHaveBeenCalledWith(
      expect.objectContaining({ resumeText: 'React and Node.js experience.' }),
    );
  });
});
