import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockFeatureUsage = {
  find: jest.fn(),
  findOneAndUpdate: jest.fn(),
};
const mockSubscriptionRepository = {
  findActiveByUser: jest.fn(),
};
const mockSystemSettingRepository = {
  findByKey: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/models/FeatureUsage.js',
  () => ({ default: mockFeatureUsage }),
);
jest.unstable_mockModule(
  '../../../src/repositories/subscription.repository.js',
  () => ({ default: mockSubscriptionRepository }),
);
jest.unstable_mockModule(
  '../../../src/repositories/systemSetting.repository.js',
  () => ({ default: mockSystemSettingRepository }),
);

const { default: featureAccessService } = await import(
  '../../../src/services/featureAccess.service.js'
);

describe('subscription feature access', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2025-03-15T12:00:00.000Z'));
    jest.clearAllMocks();
    mockSystemSettingRepository.findByKey.mockResolvedValue(null);
    mockSubscriptionRepository.findActiveByUser.mockResolvedValue(null);
    mockFeatureUsage.find.mockReturnValue({
      lean: jest.fn().mockResolvedValue([{ feature: 'askAi', count: 2 }]),
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('returns Free access and remaining monthly Ask AI usage', async () => {
    const access = await featureAccessService.getAccess('507f1f77bcf86cd799439011');

    expect(access).toMatchObject({
      plan: 'free',
      limits: { jobMatches: 3, askAi: 3, jobPosts: 3, resumeScreeningJobs: 1 },
      usage: { askAi: { used: 2, limit: 3, remaining: 1 } },
    });
    expect(access.usage.resetsAt).toBeTruthy();
  });

  test('keeps Free screening enabled when older admin settings omit its feature flag', async () => {
    mockSystemSettingRepository.findByKey.mockImplementation(async (key) => (
      key === 'subscription_plans' ? { value: { free: { features: {} } } } : null
    ));

    const access = await featureAccessService.getAccess('507f1f77bcf86cd799439011');

    expect(access.features.resumeScreening).toBe(true);
    expect(access.limits.resumeScreeningJobs).toBe(1);
  });

  test('uses active Pro settings and respects admin-disabled features', async () => {
    const startDate = new Date(Date.now() - 3 * 86400000);
    mockSubscriptionRepository.findActiveByUser.mockResolvedValue({
      plan: 'pro',
      status: 'active',
      startDate,
      endDate: new Date(Date.now() + 27 * 86400000),
      durationDays: 30,
    });
    mockSystemSettingRepository.findByKey.mockImplementation(async (key) => (
      key === 'subscription_plans'
        ? { value: { pro: { features: { detailedMatchAnalysis: false }, limits: { askAi: 40 } } } }
        : null
    ));

    const access = await featureAccessService.getAccess('507f1f77bcf86cd799439011');
    expect(access).toMatchObject({
      plan: 'pro',
      features: { detailedMatchAnalysis: false },
      limits: { askAi: 40, jobMatches: 20 },
    });
    await expect(
      featureAccessService.requireProFeature('507f1f77bcf86cd799439011', 'detailedMatchAnalysis'),
    ).rejects.toMatchObject({ statusCode: 403, code: 'PRO_FEATURE_REQUIRED' });
  });

  test.each([
    ['monthly', 30, new Date('2025-03-01T12:00:00.000Z'), new Date('2025-03-31T12:00:00.000Z')],
    ['yearly', 365, new Date('2024-06-15T12:00:00.000Z'), new Date('2025-06-15T12:00:00.000Z')],
  ])('resets Pro %s usage on the first day of the UTC calendar month', async (
    billingCycle,
    durationDays,
    startDate,
    endDate,
  ) => {
    mockSubscriptionRepository.findActiveByUser.mockResolvedValue({
      plan: 'pro',
      status: 'active',
      billingCycle,
      startDate,
      endDate,
      durationDays,
    });

    const access = await featureAccessService.getAccess('507f1f77bcf86cd799439011');

    expect(access).toMatchObject({
      plan: 'pro',
      limits: {
        askAi: 100,
        attachmentsPerPeriod: 50,
        maxAttachmentSizeMb: 25,
        resumeScreeningJobs: 10,
      },
      usage: {
        periodStartsAt: '2025-03-01T00:00:00.000Z',
        resetsAt: '2025-04-01T00:00:00.000Z',
      },
    });
    expect(mockFeatureUsage.find).toHaveBeenCalledWith(expect.objectContaining({
      periodKey: '2025-03-01T00:00:00.000Z',
    }));
  });

  test('keeps the same monthly usage record across upgrades and subscription expiration', async () => {
    const userId = '507f1f77bcf86cd799439011';
    const monthlyUsageKey = '2025-03-01T00:00:00.000Z';

    const freeAccess = await featureAccessService.getAccess(userId);
    mockSubscriptionRepository.findActiveByUser.mockResolvedValue({
      plan: 'pro',
      status: 'active',
      startDate: new Date('2025-03-01T12:00:00.000Z'),
      endDate: new Date('2025-03-31T12:00:00.000Z'),
      durationDays: 30,
    });
    const proAccess = await featureAccessService.getAccess(userId);
    mockSubscriptionRepository.findActiveByUser.mockResolvedValue({
      plan: 'pro',
      status: 'active',
      startDate: new Date('2025-03-01T12:00:00.000Z'),
      endDate: new Date('2025-03-14T12:00:00.000Z'),
      durationDays: 30,
    });
    const downgradedAccess = await featureAccessService.getAccess(userId);

    expect(freeAccess.usage.periodStartsAt).toBe(monthlyUsageKey);
    expect(proAccess.usage.periodStartsAt).toBe(monthlyUsageKey);
    expect(proAccess.usage.askAi.used).toBe(freeAccess.usage.askAi.used);
    expect(downgradedAccess).toMatchObject({
      plan: 'free',
      subscription: null,
      usage: { periodStartsAt: monthlyUsageKey, askAi: { used: freeAccess.usage.askAi.used } },
    });
    expect(mockFeatureUsage.find.mock.calls.map(([query]) => query.periodKey)).toEqual([
      monthlyUsageKey,
      monthlyUsageKey,
      monthlyUsageKey,
    ]);
  });

  test('advances usage to a new UTC month once the calendar month changes', async () => {
    const userId = '507f1f77bcf86cd799439011';
    await featureAccessService.getAccess(userId);

    jest.setSystemTime(new Date('2025-04-01T00:00:00.000Z'));
    mockFeatureUsage.find.mockReturnValue({
      lean: jest.fn().mockResolvedValue([]),
    });
    const access = await featureAccessService.getAccess(userId);

    expect(access.usage).toMatchObject({
      askAi: { used: 0, limit: 3, remaining: 3 },
      periodStartsAt: '2025-04-01T00:00:00.000Z',
      resetsAt: '2025-05-01T00:00:00.000Z',
    });
    expect(mockFeatureUsage.find).toHaveBeenLastCalledWith(expect.objectContaining({
      periodKey: '2025-04-01T00:00:00.000Z',
    }));
  });

  test('rejects a usage request atomically when its configured limit is reached', async () => {
    mockFeatureUsage.findOneAndUpdate.mockResolvedValue(null);

    await expect(
      featureAccessService.consumeLimit('507f1f77bcf86cd799439011', 'askAi', 1),
    ).rejects.toMatchObject({ statusCode: 403, code: 'SUBSCRIPTION_LIMIT_REACHED' });
  });

  test('records an allowed usage and returns the remaining quota', async () => {
    mockFeatureUsage.findOneAndUpdate.mockResolvedValue({ count: 1 });

    await expect(
      featureAccessService.consumeLimit('507f1f77bcf86cd799439011', 'askAi', 3),
    ).resolves.toMatchObject({ used: 1, limit: 3, remaining: 2 });
  });

  test('counts one Free screening allowance per distinct job each month', async () => {
    const userId = '507f1f77bcf86cd799439011';
    const jobId = '507f1f77bcf86cd799439077';
    mockFeatureUsage.findOneAndUpdate
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ resourceIds: [jobId] })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ resourceIds: [jobId] });

    await expect(
      featureAccessService.consumeUniqueResourceLimit(userId, 'resumeScreeningJobs', jobId),
    ).resolves.toMatchObject({ used: 1, limit: 1, remaining: 0, resourceIds: [jobId] });
    await expect(
      featureAccessService.consumeUniqueResourceLimit(userId, 'resumeScreeningJobs', jobId),
    ).resolves.toMatchObject({ used: 1, limit: 1, remaining: 0, resourceIds: [jobId] });

    const updates = mockFeatureUsage.findOneAndUpdate.mock.calls;
    expect(updates[1][0].$or[0]).toEqual({ resourceIds: jobId });
    expect(updates[1][0].$or[1].$expr.$lt[1]).toBe(1);
  });

  test('rejects a second distinct Free screening job within the month', async () => {
    mockFeatureUsage.findOneAndUpdate
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce(null);

    await expect(
      featureAccessService.consumeUniqueResourceLimit(
        '507f1f77bcf86cd799439011',
        'resumeScreeningJobs',
        '507f1f77bcf86cd799439088',
      ),
    ).rejects.toMatchObject({ statusCode: 403, code: 'SUBSCRIPTION_LIMIT_REACHED' });
  });

  test('uses the Pro monthly allowance of ten distinct screening jobs', async () => {
    mockSubscriptionRepository.findActiveByUser.mockResolvedValue({
      plan: 'pro',
      status: 'active',
      startDate: new Date('2025-03-01T00:00:00.000Z'),
      endDate: new Date('2025-04-01T00:00:00.000Z'),
    });
    mockFeatureUsage.findOneAndUpdate
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ resourceIds: ['507f1f77bcf86cd799439077'] });

    await expect(
      featureAccessService.consumeUniqueResourceLimit(
        '507f1f77bcf86cd799439011',
        'resumeScreeningJobs',
        '507f1f77bcf86cd799439077',
      ),
    ).resolves.toMatchObject({ used: 1, limit: 10, remaining: 9 });
    expect(
      mockFeatureUsage.findOneAndUpdate.mock.calls[1][0].$or[1].$expr.$lt[1],
    ).toBe(10);
  });

  test('downgrades expired Pro subscriptions to Free immediately', async () => {
    mockSubscriptionRepository.findActiveByUser.mockResolvedValue({
      plan: 'pro',
      status: 'active',
      startDate: new Date(Date.now() - 40 * 86400000),
      endDate: new Date(Date.now() - 1),
      durationDays: 30,
    });

    const access = await featureAccessService.getAccess('507f1f77bcf86cd799439011');
    expect(access.plan).toBe('free');
    expect(access.subscription).toBeNull();
  });
});
