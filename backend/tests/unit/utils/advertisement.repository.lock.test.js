import { beforeEach, describe, expect, jest, test } from '@jest/globals';

let lockState;

const mockAdvertisement = {};
const mockPlacementLock = {
  init: jest.fn(async () => {}),
  updateOne: jest.fn(async (filter, update) => {
    if (!lockState) {
      lockState = {
        placement: update.$setOnInsert.placement,
        owner: update.$setOnInsert.owner,
        leaseUntil: update.$setOnInsert.leaseUntil,
      };
    } else if (filter.owner && filter.owner === lockState.owner) {
      Object.assign(lockState, update.$set);
    }
    return {};
  }),
  findOneAndUpdate: jest.fn((filter, update) => ({
    lean: async () => {
      if (lockState && lockState.placement === filter.placement && lockState.leaseUntil <= filter.leaseUntil.$lte) {
        Object.assign(lockState, update.$set);
        return { ...lockState };
      }
      return null;
    },
  })),
};

jest.unstable_mockModule(
  '../../../src/models/Advertisement.js',
  () => ({ default: mockAdvertisement }),
);
jest.unstable_mockModule(
  '../../../src/models/AdvertisementPlacementLock.js',
  () => ({ default: mockPlacementLock }),
);

const { default: advertisementRepository } = await import(
  '../../../src/repositories/advertisement.repository.js'
);

describe('advertisement placement lock', () => {
  beforeEach(() => {
    lockState = null;
    jest.clearAllMocks();
  });

  test('serializes concurrent booking operations for the same placement', async () => {
    let activeOperations = 0;
    let peakConcurrentOperations = 0;
    const operation = async () => {
      activeOperations += 1;
      peakConcurrentOperations = Math.max(peakConcurrentOperations, activeOperations);
      await new Promise((resolve) => setTimeout(resolve, 30));
      activeOperations -= 1;
    };

    await Promise.all([
      advertisementRepository.withPlacementLock('feed', operation),
      advertisementRepository.withPlacementLock('feed', operation),
    ]);

    expect(peakConcurrentOperations).toBe(1);
  });

  test('uses the sidebar lock for legacy search-placement bookings', async () => {
    let activeOperations = 0;
    let peakConcurrentOperations = 0;
    const operation = async () => {
      activeOperations += 1;
      peakConcurrentOperations = Math.max(peakConcurrentOperations, activeOperations);
      await new Promise((resolve) => setTimeout(resolve, 30));
      activeOperations -= 1;
    };

    await Promise.all([
      advertisementRepository.withPlacementLock('search', operation),
      advertisementRepository.withPlacementLock('sidebar', operation),
    ]);

    expect(peakConcurrentOperations).toBe(1);
  });

  test('returns paid active campaigns that predate approval timestamps', async () => {
    const legacyAd = {
      status: 'active',
      paymentStatus: 'verified',
      approvedAt: null,
    };
    const query = {
      sort: jest.fn(() => query),
      skip: jest.fn(() => query),
      limit: jest.fn(() => query),
      populate: jest.fn(() => query),
      lean: jest.fn(async () => [legacyAd]),
    };
    mockAdvertisement.find = jest.fn(() => query);
    mockAdvertisement.countDocuments = jest.fn(async () => 1);

    const result = await advertisementRepository.findActive();

    expect(mockAdvertisement.find.mock.calls[0][0]).not.toHaveProperty('approvedAt');
    expect(result.items).toEqual([legacyAd]);
  });

  test('includes legacy search campaigns in right-sidebar active ads', async () => {
    const legacyAd = { placement: 'search', status: 'active', paymentStatus: 'verified' };
    const query = {
      sort: jest.fn(() => query),
      skip: jest.fn(() => query),
      limit: jest.fn(() => query),
      populate: jest.fn(() => query),
      lean: jest.fn(async () => [legacyAd]),
    };
    mockAdvertisement.find = jest.fn(() => query);
    mockAdvertisement.countDocuments = jest.fn(async () => 1);

    const result = await advertisementRepository.findActive({ placement: 'sidebar' });

    expect(mockAdvertisement.find.mock.calls[0][0].placement).toEqual({
      $in: ['sidebar', 'search'],
    });
    expect(result.items).toEqual([legacyAd]);
  });

  test('counts legacy search bookings against right-sidebar capacity', async () => {
    const query = {
      select: jest.fn(() => query),
      lean: jest.fn(async () => []),
    };
    mockAdvertisement.find = jest.fn(() => query);

    await advertisementRepository.findSchedulableAdvertisements(
      'sidebar',
      new Date('2026-12-20T00:00:00.000Z'),
      new Date('2026-12-27T00:00:00.000Z'),
    );

    expect(mockAdvertisement.find.mock.calls[0][0].placement).toEqual({
      $in: ['sidebar', 'search'],
    });
  });
});
