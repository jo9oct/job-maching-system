import env from '../config/env.js';
import systemSettingRepository from '../repositories/systemSetting.repository.js';

const SETTING_KEYS = {
  maintenanceMode: 'maintenance_mode',
  maintenanceMessage: 'maintenance_message',
  registrationOpen: 'registration_open',
  emailVerificationRequired: 'email_verification_required',
  jobApprovalRequired: 'job_approval_required',
  platformFeePercent: 'platform_fee_percent',
  currency: 'chapa_currency',
  maxUploadSizeMb: 'max_upload_size_mb',
  maxMessageAttachmentSizeMb: 'max_message_attachment_size_mb',
  autoCloseJobsAfterDays: 'auto_close_jobs_after_days',
};

const DEFAULTS = {
  maintenanceMode: false,
  maintenanceMessage: 'The platform is in scheduled maintenance. Some features may be temporarily unavailable.',
  registrationOpen: true,
  emailVerificationRequired: true,
  jobApprovalRequired: false,
  platformFeePercent: 5,
  currency: 'ETB',
  maxUploadSizeMb: Math.max(
    1,
    Math.round(env.uploads.maxFileSizeBytes / (1024 * 1024)),
  ),
  maxMessageAttachmentSizeMb: Math.max(
    1,
    Math.round(env.uploads.maxFileSizeBytes / (1024 * 1024)),
  ),
  autoCloseJobsAfterDays: 0,
};

const invalidSetting = (key, expected) => {
  const error = new Error(`Setting '${key}' must be ${expected}.`);
  error.statusCode = 400;
  error.code = 'INVALID_SYSTEM_SETTING_VALUE';
  return error;
};

const normalizeBoolean = (key, value) => {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  throw invalidSetting(key, 'a boolean');
};

const normalizeNumber = (key, value, { min, max, integer = false }) => {
  const parsed = typeof value === 'number'
    ? value
    : typeof value === 'string' && value.trim()
      ? Number(value)
      : Number.NaN;
  if (
    !Number.isFinite(parsed) ||
    parsed < min ||
    parsed > max ||
    (integer && !Number.isInteger(parsed))
  ) {
    throw invalidSetting(key, `a number between ${min} and ${max}${integer ? ' with no decimals' : ''}`);
  }
  return parsed;
};

const normalizeSettingValue = (key, value) => {
  switch (key.toLowerCase()) {
    case SETTING_KEYS.maintenanceMode:
    case SETTING_KEYS.registrationOpen:
    case SETTING_KEYS.emailVerificationRequired:
    case SETTING_KEYS.jobApprovalRequired:
      return normalizeBoolean(key, value);
    case SETTING_KEYS.platformFeePercent:
      return normalizeNumber(key, value, { min: 0, max: 100 });
    case SETTING_KEYS.maxUploadSizeMb:
    case SETTING_KEYS.maxMessageAttachmentSizeMb:
      return normalizeNumber(key, value, { min: 1, max: 50, integer: true });
    case SETTING_KEYS.autoCloseJobsAfterDays:
      return normalizeNumber(key, value, { min: 0, max: 365, integer: true });
    case SETTING_KEYS.maintenanceMessage: {
      const message = typeof value === 'string' ? value.trim() : '';
      if (!message || message.length > 500) {
        throw invalidSetting(key, 'a non-empty message of at most 500 characters');
      }
      return message;
    }
    case SETTING_KEYS.currency: {
      const currency = typeof value === 'string' ? value.trim().toUpperCase() : '';
      if (!['ETB', 'USD'].includes(currency)) {
        throw invalidSetting(key, 'ETB or USD');
      }
      return currency;
    }
    case 'subscription_plans':
      return normalizeSubscriptionPlans(value);
    default:
      return value;
  }
};

const readBoolean = async (key, fallback) => {
  const setting = await systemSettingRepository.findByKey(key);
  if (!setting) return fallback;
  return normalizeBoolean(key, setting.value);
};

const readNumber = async (key, fallback, limits) => {
  const setting = await systemSettingRepository.findByKey(key);
  if (!setting) return fallback;
  return normalizeNumber(key, setting.value, limits);
};

const readCurrency = async () => {
  const setting = await systemSettingRepository.findByKey(SETTING_KEYS.currency);
  if (!setting) return DEFAULTS.currency;
  return normalizeSettingValue(SETTING_KEYS.currency, setting.value);
};

const normalizeSubscriptionPlans = (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw invalidSetting('subscription_plans', 'a Free/Pro plan configuration object');
  }

  const normalizePlan = (plan, key) => {
    if (!plan || typeof plan !== 'object' || Array.isArray(plan)) {
      throw invalidSetting(`subscription_plans.${key}`, 'an object');
    }

    const normalized = { ...plan };
    if (normalized.enabled !== undefined && typeof normalized.enabled !== 'boolean') {
      throw invalidSetting(`subscription_plans.${key}.enabled`, 'a boolean');
    }
    if (normalized.currency !== undefined) {
      normalized.currency = typeof normalized.currency === 'string'
        ? normalized.currency.trim().toUpperCase()
        : '';
      if (!['ETB', 'USD'].includes(normalized.currency)) {
        throw invalidSetting(`subscription_plans.${key}.currency`, 'ETB or USD');
      }
    }
    if (normalized.amount !== undefined) {
      normalized.amount = normalizeNumber(`subscription_plans.${key}.amount`, normalized.amount, {
        min: 0,
        max: 10000000,
      });
      if (key === 'free' && normalized.amount !== 0) {
        throw invalidSetting('subscription_plans.free.amount', '0 for the Free plan');
      }
    }
    if (normalized.prices !== undefined) {
      if (!normalized.prices || typeof normalized.prices !== 'object' || Array.isArray(normalized.prices)) {
        throw invalidSetting(`subscription_plans.${key}.prices`, 'an object');
      }
      for (const [cycle, price] of Object.entries(normalized.prices)) {
        if (!['monthly', 'yearly'].includes(cycle)) {
          throw invalidSetting(`subscription_plans.${key}.prices`, 'monthly and/or yearly prices');
        }
        normalized.prices[cycle] = normalizeNumber(`subscription_plans.${key}.prices.${cycle}`, price, {
          min: 0,
          max: 10000000,
        });
      }
    }
    const durationFields = ['durationDays', 'durations'];
    for (const durationField of durationFields) {
      const durationValue = normalized[durationField];
      if (durationValue === undefined) continue;
      if (durationField === 'durationDays') {
        normalized[durationField] = normalizeNumber(`subscription_plans.${key}.${durationField}`, durationValue, {
          min: 1,
          max: 3650,
          integer: true,
        });
      } else {
        if (!durationValue || typeof durationValue !== 'object' || Array.isArray(durationValue)) {
          throw invalidSetting(`subscription_plans.${key}.${durationField}`, 'an object');
        }
        for (const [cycle, days] of Object.entries(durationValue)) {
          if (!['monthly', 'yearly'].includes(cycle)) {
            throw invalidSetting(`subscription_plans.${key}.${durationField}`, 'monthly and/or yearly durations');
          }
          normalized[durationField][cycle] = normalizeNumber(
            `subscription_plans.${key}.${durationField}.${cycle}`,
            days,
            { min: 1, max: 3650, integer: true },
          );
        }
      }
    }
    if (normalized.features !== undefined) {
      if (!normalized.features || typeof normalized.features !== 'object' || Array.isArray(normalized.features)) {
        throw invalidSetting(`subscription_plans.${key}.features`, 'an object');
      }
      for (const [feature, enabled] of Object.entries(normalized.features)) {
        if (typeof enabled !== 'boolean') {
          throw invalidSetting(`subscription_plans.${key}.features.${feature}`, 'a boolean');
        }
      }
    }
    if (normalized.limits !== undefined) {
      if (!normalized.limits || typeof normalized.limits !== 'object' || Array.isArray(normalized.limits)) {
        throw invalidSetting(`subscription_plans.${key}.limits`, 'an object');
      }
      for (const [limit, count] of Object.entries(normalized.limits)) {
        normalized.limits[limit] = normalizeNumber(`subscription_plans.${key}.limits.${limit}`, count, {
          min: 0,
          max: limit === 'maxAttachmentSizeMb' ? 50 : 100000,
          integer: true,
        });
      }
    }
    return normalized;
  };

  const normalized = { ...value };
  for (const plan of ['free', 'pro']) {
    if (normalized[plan] !== undefined) {
      normalized[plan] = normalizePlan(normalized[plan], plan);
    }
  }
  if (Object.keys(normalized).some((key) => !['free', 'pro'].includes(key))) {
    throw invalidSetting('subscription_plans', 'a configuration containing only free and pro plans');
  }
  return normalized;
};

const getMaxUploadSizeMb = () =>
  readNumber(SETTING_KEYS.maxUploadSizeMb, DEFAULTS.maxUploadSizeMb, {
    min: 1,
    max: 50,
    integer: true,
  });

const getMaxMessageAttachmentSizeMb = async () => {
  const setting = await systemSettingRepository.findByKey(
    SETTING_KEYS.maxMessageAttachmentSizeMb,
  );
  if (!setting) return getMaxUploadSizeMb();
  return normalizeNumber(SETTING_KEYS.maxMessageAttachmentSizeMb, setting.value, {
    min: 1,
    max: 50,
    integer: true,
  });
};

const readMaintenanceMessage = async () => {
  const setting = await systemSettingRepository.findByKey(
    SETTING_KEYS.maintenanceMessage,
  );
  if (!setting) return DEFAULTS.maintenanceMessage;
  return normalizeSettingValue(SETTING_KEYS.maintenanceMessage, setting.value);
};

const getPublicSettings = async () => {
  const [
    maintenanceMode,
    maintenanceMessage,
    registrationOpen,
    emailVerificationRequired,
    platformFeePercent,
    currency,
    maxUploadSizeMb,
    maxMessageAttachmentSizeMb,
  ] = await Promise.all([
    readBoolean(SETTING_KEYS.maintenanceMode, DEFAULTS.maintenanceMode),
    readMaintenanceMessage(),
    readBoolean(SETTING_KEYS.registrationOpen, DEFAULTS.registrationOpen),
    readBoolean(
      SETTING_KEYS.emailVerificationRequired,
      DEFAULTS.emailVerificationRequired,
    ),
    readNumber(SETTING_KEYS.platformFeePercent, DEFAULTS.platformFeePercent, {
      min: 0,
      max: 100,
    }),
    readCurrency(),
    getMaxUploadSizeMb(),
    getMaxMessageAttachmentSizeMb(),
  ]);

  return {
    maintenanceMode,
    maintenanceMessage,
    registrationOpen,
    emailVerificationRequired,
    platformFeePercent,
    currency,
    maxUploadSizeMb,
    maxMessageAttachmentSizeMb,
  };
};

const getRegistrationOpen = () =>
  readBoolean(SETTING_KEYS.registrationOpen, DEFAULTS.registrationOpen);

const getEmailVerificationRequired = () =>
  readBoolean(
    SETTING_KEYS.emailVerificationRequired,
    DEFAULTS.emailVerificationRequired,
  );

const getJobApprovalRequired = () =>
  readBoolean(SETTING_KEYS.jobApprovalRequired, DEFAULTS.jobApprovalRequired);

const getAutoCloseJobsAfterDays = () =>
  readNumber(
    SETTING_KEYS.autoCloseJobsAfterDays,
    DEFAULTS.autoCloseJobsAfterDays,
    { min: 0, max: 365, integer: true },
  );

const getBillingCurrency = () => readCurrency();

const getMaxUploadSizeBytes = async () => {
  const maxUploadSizeMb = await getMaxUploadSizeMb();
  return maxUploadSizeMb * 1024 * 1024;
};

const getMaxMessageAttachmentSizeBytes = async () =>
  (await getMaxMessageAttachmentSizeMb()) * 1024 * 1024;

export default {
  SETTING_KEYS,
  DEFAULTS,
  normalizeSettingValue,
  getPublicSettings,
  getRegistrationOpen,
  getEmailVerificationRequired,
  getJobApprovalRequired,
  getAutoCloseJobsAfterDays,
  getBillingCurrency,
  getMaxUploadSizeBytes,
  getMaxMessageAttachmentSizeBytes,
};
