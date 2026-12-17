import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockSystemSettingRepository = {
  findByKey: jest.fn(),
};

const mockOpenAIService = {
  getProviderInfo: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/repositories/systemSetting.repository.js',
  () => ({ default: mockSystemSettingRepository }),
);

jest.unstable_mockModule(
  '../../../src/ai/openai.service.js',
  () => ({ default: mockOpenAIService }),
);

const { default: aiFeaturesService } = await import(
  '../../../src/services/aiFeatures.service.js'
);

describe('AI feature settings', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSystemSettingRepository.findByKey.mockResolvedValue(null);
    mockOpenAIService.getProviderInfo.mockReturnValue({
      enabled: false,
      configured: false,
    });
  });

  test('uses safe defaults when AI settings are not stored yet', async () => {
    await expect(aiFeaturesService.getSettings()).resolves.toMatchObject({
      matchingThreshold: 80,
      autoMatching: true,
      resumeScreening: false,
      postAssistant: false,
      autoModeration: false,
      providerEnabled: false,
    });

    await expect(
      aiFeaturesService.requireFeature('autoMatching'),
    ).resolves.toMatchObject({ autoMatching: true, providerEnabled: false });
  });

  test('normalizes saved switch values and clamps the threshold', async () => {
    const saved = new Map([
      ['ai_matching_threshold', '120'],
      ['ai_auto_matching', 'false'],
      ['ai_resume_screening', true],
      ['ai_post_assistant', 'true'],
      ['ai_auto_moderation', false],
    ]);
    mockSystemSettingRepository.findByKey.mockImplementation(async (key) => (
      saved.has(key) ? { key, value: saved.get(key) } : null
    ));
    mockOpenAIService.getProviderInfo.mockReturnValue({
      enabled: true,
      configured: true,
    });

    await expect(aiFeaturesService.getSettings()).resolves.toMatchObject({
      matchingThreshold: 99,
      autoMatching: false,
      resumeScreening: true,
      postAssistant: true,
      autoModeration: false,
      providerEnabled: true,
    });
  });

  test('rejects a provider-dependent feature when the provider is unavailable', async () => {
    await expect(
      aiFeaturesService.requireFeature('postAssistant'),
    ).rejects.toMatchObject({
      statusCode: 503,
      code: 'AI_FEATURE_DISABLED',
    });

    mockSystemSettingRepository.findByKey.mockImplementation(async (key) => (
      key === 'ai_post_assistant'
        ? { key, value: true }
        : null
    ));

    await expect(
      aiFeaturesService.requireFeature('postAssistant'),
    ).rejects.toMatchObject({
      statusCode: 503,
      code: 'AI_PROVIDER_DISABLED',
    });
  });
});
