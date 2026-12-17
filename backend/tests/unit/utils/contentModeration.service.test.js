import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockOpenAIService = {
  generateJson: jest.fn(),
};

const mockAIFeaturesService = {
  getSettings: jest.fn(),
  requireFeature: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/ai/openai.service.js',
  () => ({ default: mockOpenAIService }),
);

jest.unstable_mockModule(
  '../../../src/services/aiFeatures.service.js',
  () => ({ default: mockAIFeaturesService }),
);

const { default: contentModerationService } = await import(
  '../../../src/ai/contentModeration.service.js'
);

describe('automatic post-text moderation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAIFeaturesService.getSettings.mockResolvedValue({
      autoModeration: false,
      providerEnabled: false,
    });
    mockAIFeaturesService.requireFeature.mockResolvedValue({});
    mockOpenAIService.generateJson.mockResolvedValue({
      flagged: false,
      reason: '',
    });
  });

  test('does not call the provider when automatic moderation is off', async () => {
    await expect(
      contentModerationService.moderatePostText('A normal community update.'),
    ).resolves.toBeNull();
    expect(mockOpenAIService.generateJson).not.toHaveBeenCalled();
  });

  test('returns the provider moderation decision when the setting is on', async () => {
    mockAIFeaturesService.getSettings.mockResolvedValue({
      autoModeration: true,
      providerEnabled: true,
    });
    mockOpenAIService.generateJson.mockResolvedValue({
      flagged: true,
      reason: 'Potential targeted harassment.',
    });

    await expect(
      contentModerationService.moderatePostText('A post to review.'),
    ).resolves.toEqual({
      flagged: true,
      reason: 'Potential targeted harassment.',
    });
    expect(mockAIFeaturesService.requireFeature).toHaveBeenCalledWith(
      'autoModeration',
      { autoModeration: true, providerEnabled: true },
    );
  });
});
