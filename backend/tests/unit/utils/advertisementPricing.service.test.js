import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const systemSettingRepository = {
  findByKey: jest.fn(),
  upsertByKey: jest.fn(),
};
const advertisementRepository = {
  withPlacementLocks: jest.fn(),
};
const platformSettingsService = {
  getBillingCurrency: jest.fn(),
};

jest.unstable_mockModule('../../../src/repositories/systemSetting.repository.js', () => ({
  default: systemSettingRepository,
}));
jest.unstable_mockModule('../../../src/repositories/advertisement.repository.js', () => ({
  default: advertisementRepository,
}));
jest.unstable_mockModule('../../../src/services/platformSettings.service.js', () => ({
  default: platformSettingsService,
}));

const { default: advertisementPricingService } = await import(
  '../../../src/services/advertisementPricing.service.js'
);

describe('advertisement pricing placements', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    systemSettingRepository.findByKey.mockResolvedValue({
      value: {
        prices: {
          homepage: { 7: 100, 15: 200, 30: 300 },
          jobs: { 7: 100, 15: 200, 30: 300 },
          profile: { 7: 100, 15: 200, 30: 300 },
          feed: { 7: 100, 15: 200, 30: 300 },
          search: { 7: 100, 15: 200, 30: 300 },
        },
        capacities: {
          homepage: { type: 'exclusive', maxAds: 1 },
          jobs: { type: 'exclusive', maxAds: 1 },
          profile: { type: 'exclusive', maxAds: 1 },
          feed: { type: 'exclusive', maxAds: 1 },
          search: { type: 'exclusive', maxAds: 1 },
        },
      },
    });
    platformSettingsService.getBillingCurrency.mockResolvedValue('ETB');
  });

  test('returns only supported placements and tolerates legacy pricing during admin migration', async () => {
    const result = await advertisementPricingService.getPricing();

    expect(result.placements).toEqual(['feed', 'jobs', 'sidebar']);
    expect(result.prices).toMatchObject({
      feed: { 7: 100 },
      jobs: { 7: 100 },
      sidebar: { 7: 100 },
    });
    expect(result.prices).not.toHaveProperty('homepage');
    expect(result.capacities).toMatchObject({
      sidebar: { type: 'exclusive', maxAds: 1 },
    });
    expect(result.proDiscountPercent).toBe(15);
  });

  test('returns an administrator-configured Pro discount with the package price', async () => {
    systemSettingRepository.findByKey.mockResolvedValue({
      value: {
        prices: {
          feed: { 7: 100, 15: 200, 30: 300 },
          jobs: { 7: 100, 15: 200, 30: 300 },
          sidebar: { 7: 100, 15: 200, 30: 300 },
        },
        proDiscountPercent: 20,
      },
    });

    await expect(advertisementPricingService.getPrice('feed', 7))
      .resolves.toMatchObject({ amount: 100, currency: 'ETB', proDiscountPercent: 20 });
  });

  test('saves the admin-configured Pro discount with campaign pricing', async () => {
    const prices = {
      feed: { 7: 100, 15: 200, 30: 300 },
      jobs: { 7: 100, 15: 200, 30: 300 },
      sidebar: { 7: 100, 15: 200, 30: 300 },
    };
    const capacities = Object.fromEntries(
      ['feed', 'jobs', 'sidebar'].map((placement) => [
        placement,
        { type: 'exclusive', maxAds: 1 },
      ]),
    );
    const currentSetting = { value: { prices, capacities, proDiscountPercent: 15 } };
    systemSettingRepository.findByKey
      .mockResolvedValueOnce(currentSetting)
      .mockResolvedValueOnce({ value: { prices, capacities, proDiscountPercent: 12 } });
    systemSettingRepository.upsertByKey.mockResolvedValue({});
    advertisementRepository.withPlacementLocks.mockImplementation(
      async (_placements, operation) => operation(),
    );

    const result = await advertisementPricingService.savePricing(
      prices,
      '507f1f77bcf86cd799439011',
      capacities,
      12,
    );

    expect(systemSettingRepository.upsertByKey).toHaveBeenCalledWith(
      'advertisement_package_prices',
      expect.objectContaining({
        value: expect.objectContaining({ proDiscountPercent: 12 }),
      }),
    );
    expect(result.proDiscountPercent).toBe(12);
  });

  test('requires unsupported placements to be rejected', async () => {
    await expect(advertisementPricingService.getPrice('homepage', 7))
      .rejects.toMatchObject({ statusCode: 400 });
  });

  test('requires sidebar rates and capacity when no legacy search settings exist', async () => {
    systemSettingRepository.findByKey.mockResolvedValue({
      value: {
        prices: {
          feed: { 7: 100, 15: 200, 30: 300 },
          jobs: { 7: 100, 15: 200, 30: 300 },
        },
        capacities: {
          feed: { type: 'exclusive', maxAds: 1 },
          jobs: { type: 'exclusive', maxAds: 1 },
        },
      },
    });

    await expect(advertisementPricingService.getPrice('sidebar', 7))
      .rejects.toMatchObject({ statusCode: 409 });
    await expect(advertisementPricingService.getCapacity('sidebar'))
      .rejects.toMatchObject({ statusCode: 409 });
  });
});
