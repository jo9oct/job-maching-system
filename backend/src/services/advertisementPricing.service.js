import systemSettingRepository from '../repositories/systemSetting.repository.js';
import advertisementRepository from '../repositories/advertisement.repository.js';
import platformSettingsService from './platformSettings.service.js';

const SETTING_KEY = 'advertisement_package_prices';
const PACKAGE_DAYS = Object.freeze([7, 15, 30]);
const PLACEMENTS = Object.freeze(['feed', 'jobs', 'sidebar']);
const CAPACITY_TYPES = Object.freeze(['exclusive', 'shared']);
const DEFAULT_PRO_AD_DISCOUNT_PERCENT = 15;

const invalidPricing = () => {
  const error = new Error('Advertisement package prices must be positive numbers for each placement and duration.');
  error.statusCode = 400;
  return error;
};

const invalidCapacity = () => {
  const error = new Error('Configure each placement as exclusive or shared with a valid capacity.');
  error.statusCode = 400;
  return error;
};

const normalizeProDiscountPercent = (value) => {
  const discount = Number(value);
  if (!Number.isFinite(discount) || discount < 0 || discount > 99.99) {
    const error = new Error('The Pro advertisement discount must be between 0 and 99.99 percent.');
    error.statusCode = 400;
    throw error;
  }
  return discount;
};

const normalizePricing = (value, { allowMissing = false } = {}) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw invalidPricing();
  }

  const normalized = {};
  for (const placement of PLACEMENTS) {
    const row = value[placement] || (placement === 'sidebar' ? value.search : undefined);
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      if (allowMissing && row === undefined) continue;
      throw invalidPricing();
    }

    normalized[placement] = {};
    for (const days of PACKAGE_DAYS) {
      const amount = Number(row[String(days)]);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) {
        throw invalidPricing();
      }
      normalized[placement][String(days)] = amount;
    }
  }

  return normalized;
};

const normalizeCapacities = (value, { allowMissing = false } = {}) => {
  if (value === undefined || value === null) return null;
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw invalidCapacity();
  }

  const normalized = {};
  for (const placement of PLACEMENTS) {
    const config = value[placement] || (placement === 'sidebar' ? value.search : undefined);
    if (allowMissing && config === undefined) continue;
    if (
      !config ||
      typeof config !== 'object' ||
      !CAPACITY_TYPES.includes(config.type) ||
      !Number.isInteger(Number(config.maxAds)) ||
      Number(config.maxAds) < 1 ||
      Number(config.maxAds) > 10000 ||
      (config.type === 'exclusive' && Number(config.maxAds) !== 1)
    ) {
      throw invalidCapacity();
    }

    normalized[placement] = {
      type: config.type,
      maxAds: Number(config.maxAds),
    };
  }

  return normalized;
};

const getSettingValues = (value) => {
  if (value && typeof value === 'object' && !Array.isArray(value) && value.prices) {
    return {
      prices: value.prices,
      capacities: value.capacities,
      proDiscountPercent: value.proDiscountPercent,
    };
  }
  return { prices: value, capacities: null, proDiscountPercent: undefined };
};

const getPricing = async () => {
  const setting = await systemSettingRepository.findByKey(SETTING_KEY);
  let prices = null;
  let capacities = null;
  let proDiscountPercent = DEFAULT_PRO_AD_DISCOUNT_PERCENT;
  if (setting) {
    const values = getSettingValues(setting.value);
    prices = normalizePricing(values.prices, { allowMissing: true });
    capacities = normalizeCapacities(values.capacities, { allowMissing: true });
    proDiscountPercent = values.proDiscountPercent === undefined
      ? DEFAULT_PRO_AD_DISCOUNT_PERCENT
      : normalizeProDiscountPercent(values.proDiscountPercent);
  }

  return {
    prices,
    capacities,
    proDiscountPercent,
    currency: await platformSettingsService.getBillingCurrency(),
    packageDays: PACKAGE_DAYS,
    placements: PLACEMENTS,
  };
};

const savePricing = async (value, updatedBy, capacityValue, discountValue) => {
  return advertisementRepository.withPlacementLocks(PLACEMENTS, async () => {
    const prices = normalizePricing(value);
    const currentSetting = await systemSettingRepository.findByKey(SETTING_KEY);
    const currentValues = currentSetting ? getSettingValues(currentSetting.value) : {};
    const capacities = normalizeCapacities(
      capacityValue === undefined ? currentValues.capacities : capacityValue,
    );
    const proDiscountPercent = normalizeProDiscountPercent(
      discountValue ?? currentValues.proDiscountPercent ?? DEFAULT_PRO_AD_DISCOUNT_PERCENT,
    );
    const settingValue = capacities
      ? { prices, capacities, proDiscountPercent }
      : { prices, proDiscountPercent };
    await systemSettingRepository.upsertByKey(SETTING_KEY, {
      value: settingValue,
      description: 'Advertisement prices, Pro discount, and placement capacity by package.',
      category: 'advertising',
      isPublic: false,
      updatedBy,
    });
    return getPricing();
  });
};

const getCapacity = async (placement) => {
  const { capacities } = await getPricing();
  const capacity = capacities?.[placement];
  if (!capacity) {
    const error = new Error(`The ${placement} advertisement placement capacity has not been configured.`);
    error.statusCode = 409;
    error.isOperational = true;
    throw error;
  }
  return capacity;
};

const getPrice = async (placement, packageDays) => {
  if (!PLACEMENTS.includes(placement) || !PACKAGE_DAYS.includes(Number(packageDays))) {
    const error = new Error('Choose a supported advertisement placement and package duration.');
    error.statusCode = 400;
    throw error;
  }

  const { prices, currency, proDiscountPercent } = await getPricing();
  const amount = prices?.[placement]?.[String(packageDays)];
  if (!amount) {
    const error = new Error('This advertisement package is not configured by an administrator yet.');
    error.statusCode = 409;
    throw error;
  }

  return { amount, currency, proDiscountPercent };
};

export default {
  SETTING_KEY,
  PACKAGE_DAYS,
  PLACEMENTS,
  CAPACITY_TYPES,
  DEFAULT_PRO_AD_DISCOUNT_PERCENT,
  getPricing,
  savePricing,
  getPrice,
  getCapacity,
};
