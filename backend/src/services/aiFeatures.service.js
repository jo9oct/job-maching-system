import systemSettingRepository from '../repositories/systemSetting.repository.js';
import openaiService from '../ai/openai.service.js';

const SETTING_KEYS = {
  matchingThreshold: 'ai_matching_threshold',
  autoMatching: 'ai_auto_matching',
  resumeScreening: 'ai_resume_screening',
  resumeGuidance: 'ai_resume_guidance',
  candidateRanking: 'ai_candidate_ranking',
  postAssistant: 'ai_post_assistant',
  autoModeration: 'ai_auto_moderation',
};

const DEFAULTS = {
  matchingThreshold: 80,
  autoMatching: true,
  resumeScreening: false,
  resumeGuidance: false,
  candidateRanking: false,
  postAssistant: false,
  autoModeration: false,
};

const providerRequiredFeatures = new Set([
  'resumeScreening',
  'resumeGuidance',
  'candidateRanking',
  'postAssistant',
  'autoModeration',
]);

const featureNames = new Set([
  'autoMatching',
  'resumeScreening',
  'resumeGuidance',
  'candidateRanking',
  'postAssistant',
  'autoModeration',
]);

const parseBoolean = (value, fallback) => {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return fallback;
};

const getSettings = async () => {
  const keys = Object.values(SETTING_KEYS);
  const records = await Promise.all(
    keys.map((key) => systemSettingRepository.findByKey(key)),
  );
  const values = new Map(
    records.filter(Boolean).map((setting) => [setting.key, setting.value]),
  );
  const rawThreshold = Number(
    values.get(SETTING_KEYS.matchingThreshold),
  );
  const provider = openaiService.getProviderInfo();

  return {
    matchingThreshold: Number.isFinite(rawThreshold)
      ? Math.min(99, Math.max(50, rawThreshold))
      : DEFAULTS.matchingThreshold,
    autoMatching: parseBoolean(
      values.get(SETTING_KEYS.autoMatching),
      DEFAULTS.autoMatching,
    ),
    resumeScreening: parseBoolean(
      values.get(SETTING_KEYS.resumeScreening),
      DEFAULTS.resumeScreening,
    ),
    resumeGuidance: parseBoolean(
      values.get(SETTING_KEYS.resumeGuidance),
      DEFAULTS.resumeGuidance,
    ),
    candidateRanking: parseBoolean(
      values.get(SETTING_KEYS.candidateRanking),
      DEFAULTS.candidateRanking,
    ),
    postAssistant: parseBoolean(
      values.get(SETTING_KEYS.postAssistant),
      DEFAULTS.postAssistant,
    ),
    autoModeration: parseBoolean(
      values.get(SETTING_KEYS.autoModeration),
      DEFAULTS.autoModeration,
    ),
    providerEnabled: provider.enabled && provider.configured,
  };
};

const createFeatureError = (message, code) => {
  const error = new Error(message);
  error.statusCode = 503;
  error.code = code;
  return error;
};

const requireFeature = async (feature, existingSettings) => {
  const settings = existingSettings || await getSettings();

  if (!featureNames.has(feature)) {
    throw new TypeError(`Unknown AI feature: ${feature}`);
  }

  if (!settings[feature]) {
    throw createFeatureError(
      'This AI feature is currently disabled by an administrator.',
      'AI_FEATURE_DISABLED',
    );
  }

  if (
    providerRequiredFeatures.has(feature) &&
    !settings.providerEnabled
  ) {
    throw createFeatureError(
      'This AI feature is enabled, but the AI provider is not configured.',
      'AI_PROVIDER_DISABLED',
    );
  }

  return settings;
};

export default {
  getSettings,
  requireFeature,
};
