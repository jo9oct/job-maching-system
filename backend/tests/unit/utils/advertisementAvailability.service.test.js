import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockAdvertisementRepository = {
  findScheduleOverlaps: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/repositories/advertisement.repository.js',
  () => ({ default: mockAdvertisementRepository }),
);

const { getAvailabilityForRange } = await import(
  '../../../src/services/advertisementAvailability.service.js'
);

const start = new Date('2027-01-10T00:00:00.000Z');
const end = new Date('2027-01-17T00:00:00.000Z');
const ad = (startDate, endDate) => ({ startDate, endDate });

describe('advertisement placement availability', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAdvertisementRepository.findScheduleOverlaps.mockResolvedValue([]);
  });

  test('blocks exclusive placement when an advertisement overlaps the requested dates', async () => {
    mockAdvertisementRepository.findScheduleOverlaps.mockResolvedValue([
      ad(new Date('2027-01-12T00:00:00.000Z'), new Date('2027-01-14T00:00:00.000Z')),
    ]);

    const result = await getAvailabilityForRange(
      'feed',
      start,
      end,
      { capacity: { type: 'exclusive', maxAds: 1 } },
    );

    expect(result.available).toBe(false);
    expect(result.peakOccupancy).toBe(1);
  });

  test('allows shared campaigns whose peak occupancy is below configured capacity', async () => {
    mockAdvertisementRepository.findScheduleOverlaps.mockResolvedValue([
      ad(new Date('2027-01-10T00:00:00.000Z'), new Date('2027-01-13T00:00:00.000Z')),
      ad(new Date('2027-01-13T00:00:00.000Z'), new Date('2027-01-17T00:00:00.000Z')),
    ]);

    const result = await getAvailabilityForRange(
      'feed',
      start,
      end,
      { capacity: { type: 'shared', maxAds: 2 } },
    );

    expect(result.available).toBe(true);
    expect(result.peakOccupancy).toBe(1);
    expect(result.remainingCapacity).toBe(1);
  });

  test('blocks shared placement when its configured maximum is reached', async () => {
    mockAdvertisementRepository.findScheduleOverlaps.mockResolvedValue([
      ad(new Date('2027-01-10T00:00:00.000Z'), new Date('2027-01-17T00:00:00.000Z')),
      ad(new Date('2027-01-12T00:00:00.000Z'), new Date('2027-01-15T00:00:00.000Z')),
    ]);

    const result = await getAvailabilityForRange(
      'feed',
      start,
      end,
      { capacity: { type: 'shared', maxAds: 2 } },
    );

    expect(result.available).toBe(false);
    expect(result.peakOccupancy).toBe(2);
  });

  test('treats a campaign ending at the requested start as non-overlapping', async () => {
    mockAdvertisementRepository.findScheduleOverlaps.mockResolvedValue([
      ad(new Date('2027-01-03T00:00:00.000Z'), start),
    ]);

    const result = await getAvailabilityForRange(
      'feed',
      start,
      end,
      { capacity: { type: 'exclusive', maxAds: 1 } },
    );

    expect(result.available).toBe(true);
    expect(result.peakOccupancy).toBe(0);
  });
});
