import FeatureUsage from '../models/FeatureUsage.js';
import subscriptionRepository from '../repositories/subscription.repository.js';
import systemSettingRepository from '../repositories/systemSetting.repository.js';

export const DEFAULT_SUBSCRIPTION_PLANS = Object.freeze({
  free: {
    enabled: true,
    amount: 0,
    currency: 'ETB',
    durationDays: 30,
    features: {
      resumeScreening: true,
    },
    limits: {
      jobMatches: 3,
      askAi: 3,
      jobPosts: 3,
      resumeScreeningJobs: 1,
      attachmentsPerPeriod: 2,
      maxAttachmentSizeMb: 5,
    },
  },
  pro: {
    enabled: true,
    currency: 'ETB',
    prices: {
      monthly: 500,
      yearly: 4800,
    },
    durations: {
      monthly: 30,
      yearly: 365,
    },
    features: {
      advancedRecommendations: true,
      detailedMatchAnalysis: true,
      resumeGuidance: true,
      resumeScreening: true,
      candidateRanking: true,
      candidateDiscovery: true,
      aiPostWriting: true,
      advertisingCampaigns: true,
    },
    limits: {
      jobMatches: 20,
      askAi: 100,
      jobPosts: 20,
      resumeScreeningJobs: 10,
      attachmentsPerPeriod: 50,
      maxAttachmentSizeMb: 25,
    },
  },
});

const proFeatureNames = new Set(
  Object.keys(DEFAULT_SUBSCRIPTION_PLANS.pro.features),
);

const createError = (message, statusCode, code) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
};

const mergePlanConfig = (configured = {}) => {
  const free = { ...DEFAULT_SUBSCRIPTION_PLANS.free, ...(configured.free || {}) };
  free.features = { ...DEFAULT_SUBSCRIPTION_PLANS.free.features, ...(configured.free?.features || {}) };
  free.limits = { ...DEFAULT_SUBSCRIPTION_PLANS.free.limits, ...(configured.free?.limits || {}) };

  const pro = { ...DEFAULT_SUBSCRIPTION_PLANS.pro, ...(configured.pro || {}) };
  pro.prices = { ...DEFAULT_SUBSCRIPTION_PLANS.pro.prices, ...(configured.pro?.prices || {}) };
  pro.durations = { ...DEFAULT_SUBSCRIPTION_PLANS.pro.durations, ...(configured.pro?.durations || {}) };
  pro.features = { ...DEFAULT_SUBSCRIPTION_PLANS.pro.features, ...(configured.pro?.features || {}) };
  pro.limits = { ...DEFAULT_SUBSCRIPTION_PLANS.pro.limits, ...(configured.pro?.limits || {}) };

  return { free, pro };
};

const getPlanConfig = async () => {
  const setting = await systemSettingRepository.findByKey('subscription_plans');
  const config = mergePlanConfig(setting?.value);
  const billingCurrency = await systemSettingRepository.findByKey('chapa_currency');
  if (!setting?.value?.free?.currency) {
    config.free.currency = billingCurrency?.value || config.free.currency;
  }
  if (!setting?.value?.pro?.currency) {
    config.pro.currency = billingCurrency?.value || config.pro.currency;
  }
  return config;
};

const findActiveSubscription = async (userId) => {
  const subscription = await subscriptionRepository.findActiveByUser(userId);
  const endDate = subscription?.endDate || subscription?.expiresAt;
  return endDate && new Date(endDate) <= new Date() ? null : subscription;
};

const getPeriodStart = (now = new Date()) => {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
};

const getAccess = async (userId) => {
  if (!userId) throw createError('User ID is required.', 401, 'AUTHENTICATION_REQUIRED');

  const [config, subscription] = await Promise.all([
    getPlanConfig(),
    findActiveSubscription(userId),
  ]);
  const plan = subscription?.plan === 'pro' && config.pro.enabled ? 'pro' : 'free';
  const planConfig = config[plan];
  const periodStart = getPeriodStart();
  const periodKey = periodStart.toISOString();

  const usageRecords = await FeatureUsage.find({
    userId,
    periodKey,
    feature: { $in: ['askAi', 'attachments', 'resumeScreeningJobs'] },
  }).lean();
  const usage = Object.fromEntries(usageRecords.map(({ feature, count, resourceIds }) => [
    feature,
    { count, resourceIds: resourceIds || [] },
  ]));
  const screenedJobIds = (usage.resumeScreeningJobs?.resourceIds || []).map(String);
  const screenedJobsUsed = screenedJobIds.length || usage.resumeScreeningJobs?.count || 0;

  return {
    plan,
    subscription: plan === 'pro' ? subscription : null,
    features: planConfig.features,
    limits: planConfig.limits,
    usage: {
      askAi: {
        used: usage.askAi?.count || 0,
        limit: planConfig.limits.askAi,
        remaining: Math.max(0, planConfig.limits.askAi - (usage.askAi?.count || 0)),
      },
      attachments: {
        used: usage.attachments?.count || 0,
        limit: planConfig.limits.attachmentsPerPeriod,
        remaining: Math.max(0, planConfig.limits.attachmentsPerPeriod - (usage.attachments?.count || 0)),
      },
      resumeScreeningJobs: {
        used: screenedJobsUsed,
        limit: planConfig.limits.resumeScreeningJobs,
        remaining: Math.max(0, planConfig.limits.resumeScreeningJobs - screenedJobsUsed),
        jobIds: screenedJobIds,
      },
      periodStartsAt: periodKey,
      resetsAt: new Date(Date.UTC(periodStart.getUTCFullYear(), periodStart.getUTCMonth() + 1, 1)).toISOString(),
    },
  };
};

const requireProFeature = async (userId, feature) => {
  if (!proFeatureNames.has(feature)) throw new TypeError(`Unknown subscription feature: ${feature}`);
  const access = await getAccess(userId);
  const available = access.plan === 'pro' && access.features[feature] === true;
  if (!available) {
    throw createError(
      'This feature requires an active Pro subscription. Upgrade to Pro to continue.',
      403,
      'PRO_FEATURE_REQUIRED',
    );
  }
  return access;
};

const consumeLimit = async (userId, feature, limit) => {
  if (!Number.isInteger(limit) || limit < 0) throw new TypeError('Usage limit must be a non-negative integer.');
  if (limit === 0) {
    throw createError('You have reached the usage limit for this feature. Upgrade your plan to continue.', 403, 'SUBSCRIPTION_LIMIT_REACHED');
  }

  const access = await getAccess(userId);
  const periodKey = access.usage.periodStartsAt;
  const query = { userId, feature, periodKey, count: { $lt: limit } };

  try {
    const updated = await FeatureUsage.findOneAndUpdate(
      query,
      { $inc: { count: 1 }, $setOnInsert: { userId, feature, periodKey } },
      { new: true, upsert: true },
    );
    if (!updated || updated.count > limit) {
      throw createError('You have reached the usage limit for this feature. Upgrade your plan to continue.', 403, 'SUBSCRIPTION_LIMIT_REACHED');
    }
    return { used: updated.count, limit, remaining: limit - updated.count };
  } catch (error) {
    if (error.code === 'SUBSCRIPTION_LIMIT_REACHED') throw error;
    if (error.code !== 11000) throw error;
    const updated = await FeatureUsage.findOneAndUpdate(
      query,
      { $inc: { count: 1 } },
      { new: true },
    );
    if (!updated) {
      throw createError('You have reached the usage limit for this feature. Upgrade your plan to continue.', 403, 'SUBSCRIPTION_LIMIT_REACHED');
    }
    return { used: updated.count, limit, remaining: limit - updated.count };
  }
};

const releaseLimit = async (userId, feature, periodKey) => {
  const result = await FeatureUsage.findOneAndUpdate(
    { userId, feature, periodKey, count: { $gt: 0 } },
    { $inc: { count: -1 } },
    { new: true },
  );
  return result;
};

const consumeUniqueResourceLimit = async (userId, feature, resourceId) => {
  const access = await getAccess(userId);
  const limit = Number(access.limits[feature]);
  const normalizedResourceId = String(resourceId || '').trim();
  if (!Number.isInteger(limit) || limit < 0) {
    throw new TypeError(`No valid subscription limit is configured for ${feature}.`);
  }
  if (!normalizedResourceId) {
    throw new TypeError('A resource ID is required to consume a unique usage limit.');
  }
  if (limit === 0) {
    throw createError('You have reached the usage limit for this feature. Upgrade your plan to continue.', 403, 'SUBSCRIPTION_LIMIT_REACHED');
  }

  const periodKey = access.usage.periodStartsAt;
  const key = { userId, feature, periodKey };
  try {
    await FeatureUsage.findOneAndUpdate(
      key,
      { $setOnInsert: key },
      { new: true, upsert: true },
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }

  const updated = await FeatureUsage.findOneAndUpdate(
    {
      ...key,
      $or: [
        { resourceIds: normalizedResourceId },
        { $expr: { $lt: [{ $size: { $ifNull: ['$resourceIds', []] } }, limit] } },
      ],
    },
    { $addToSet: { resourceIds: normalizedResourceId } },
    { new: true },
  );
  if (!updated) {
    throw createError('You have reached the usage limit for this feature. Upgrade your plan to continue.', 403, 'SUBSCRIPTION_LIMIT_REACHED');
  }

  const resourceIds = (updated.resourceIds || []).map(String);
  const used = resourceIds.length;
  return {
    used,
    limit,
    remaining: Math.max(0, limit - used),
    resourceIds,
  };
};

const getPlans = async () => {
  const config = await getPlanConfig();
  return [
    {
      name: 'free',
      amount: config.free.amount,
      currency: config.free.currency,
      durationDays: config.free.durationDays,
      billingCycle: 'monthly',
      features: config.free.features,
      limits: config.free.limits,
    },
    ...Object.entries(config.pro.prices).map(([billingCycle, amount]) => ({
      name: 'pro',
      amount,
      currency: config.pro.currency,
      durationDays: config.pro.durations[billingCycle],
      billingCycle,
      enabled: config.pro.enabled,
      features: config.pro.features,
      limits: config.pro.limits,
    })),
  ];
};

export default {
  getAccess,
  getPlanConfig,
  getPlans,
  requireProFeature,
  consumeLimit,
  consumeUniqueResourceLimit,
  releaseLimit,
};
