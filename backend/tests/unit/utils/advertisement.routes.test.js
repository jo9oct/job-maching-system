import { describe, expect, jest, test, beforeEach } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockUserId = '507f1f77bcf86cd799439011';
const mockAdId = '507f1f77bcf86cd799439022';

const mockUser = {
  _id: mockUserId,
  firstName: 'Advertiser',
  lastName: 'User',
  email: 'advertiser@example.com',
  role: 'employer',
  emailVerified: true,
  status: 'active',
  tokenVersion: 0,
};

const mockAdvertisement = {
  _id: mockAdId,
  advertiserId: mockUserId,
  advertiser: mockUserId,
  title: 'Senior Developer Bootcamp',
  description: 'Join our comprehensive senior developer training program.',
  targetUrl: 'https://example.com/bootcamp',
  mediaUrl: 'https://example.com/ad.png',
  image: 'https://example.com/ad.png',
  placement: 'feed',
  status: 'pending_payment',
  budget: 5000,
  packageDays: 7,
  paymentStatus: 'unpaid',
  currency: 'ETB',
  spentAmount: 0,
  amountSpent: 0,
  startsAt: new Date(Date.now() + 86400000),
  startDate: new Date(Date.now() + 86400000),
  endsAt: new Date(Date.now() + 86400000 * 10),
  endDate: new Date(Date.now() + 86400000 * 10),
  impressions: 0,
  clicks: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockUserRepository = {
  findById: jest.fn(),
};

const mockAdvertisementRepository = {
  create: jest.fn(),
  findById: jest.fn(),
  findByAdvertiser: jest.fn(),
  findScheduleOverlaps: jest.fn(),
  withPlacementLock: jest.fn(),
  withPlacementLocks: jest.fn(),
  updateById: jest.fn(),
  deleteById: jest.fn(),
  findActive: jest.fn(),
  incrementImpressions: jest.fn(),
  incrementClicks: jest.fn(),
  incrementTracking: jest.fn(),
  findExpiredActive: jest.fn(),
  markExpired: jest.fn(),
  findScheduledReadyToStart: jest.fn(),
  markScheduledActive: jest.fn(),
  expirePendingBookings: jest.fn(),
  markPendingBookingExpired: jest.fn(),
};

const packagePrices = Object.fromEntries(
  ['feed', 'jobs', 'sidebar'].map((placement) => [
    placement,
    { 7: 120, 15: 240, 30: 450 },
  ]),
);
const packageCapacities = Object.fromEntries(
  ['feed', 'jobs', 'sidebar'].map((placement) => [
    placement,
    { type: 'exclusive', maxAds: 1 },
  ]),
);
const bookingReservations = [];
let placementLockTail = Promise.resolve();
const settingValue = { prices: packagePrices, capacities: packageCapacities };
const mockSystemSettingRepository = {
  findByKey: jest.fn(async (key) => (
    key === 'advertisement_package_prices'
      ? { key, value: settingValue }
      : null
  )),
};
const mockPlatformAdvertisementRepository = {
  findEligible: jest.fn(),
  expireActive: jest.fn(),
};
const mockAdvertisementTrackingEvent = {
  create: jest.fn(),
};
const mockPaymentService = {
  initializePayment: jest.fn(),
};
const mockPaymentRepository = {
  updateById: jest.fn(),
};
const mockFeatureAccessService = {
  requireProFeature: jest.fn().mockResolvedValue({ plan: 'pro' }),
};

jest.unstable_mockModule(
  '../../../src/repositories/user.repository.js',
  () => ({ default: mockUserRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/systemSetting.repository.js',
  () => ({ default: mockSystemSettingRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/platformAdvertisement.repository.js',
  () => ({ default: mockPlatformAdvertisementRepository }),
);

jest.unstable_mockModule(
  '../../../src/models/AdvertisementTrackingEvent.js',
  () => ({ default: mockAdvertisementTrackingEvent }),
);

jest.unstable_mockModule(
  '../../../src/services/payment.service.js',
  () => ({ default: mockPaymentService }),
);

jest.unstable_mockModule(
  '../../../src/repositories/payment.repository.js',
  () => ({ default: mockPaymentRepository }),
);

jest.unstable_mockModule(
  '../../../src/repositories/advertisement.repository.js',
  () => ({ default: mockAdvertisementRepository }),
);

jest.unstable_mockModule(
  '../../../src/services/featureAccess.service.js',
  () => ({ default: mockFeatureAccessService }),
);

const { default: app } = await import('../../../src/app.js');
const { default: env } = await import('../../../src/config/env.js');
const { default: advertisementService } = await import(
  '../../../src/services/advertisement.service.js'
);

const authToken = jwt.sign(
  {
    sub: mockUserId,
    role: 'employer',
    tokenVersion: 0,
  },
  env.JWT_SECRET || 'testjwtsecretstring1234567890123456',
  {
    issuer: env.JWT_ISSUER || undefined,
    audience: env.JWT_AUDIENCE || undefined,
  },
);

describe('Advertisement Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUserRepository.findById.mockResolvedValue(mockUser);
    mockFeatureAccessService.requireProFeature.mockResolvedValue({ plan: 'pro' });
    mockAdvertisementRepository.create.mockReset();
    for (const placement of Object.keys(packageCapacities)) {
      packageCapacities[placement] = { type: 'exclusive', maxAds: 1 };
    }
    bookingReservations.length = 0;
    placementLockTail = Promise.resolve();
    mockAdvertisementRepository.withPlacementLock.mockImplementation(async (_placement, operation) => {
      const previousLock = placementLockTail;
      let releaseLock;
      placementLockTail = new Promise((resolve) => {
        releaseLock = resolve;
      });

      await previousLock;
      try {
        return await operation();
      } finally {
        releaseLock();
      }
    });
    mockAdvertisementRepository.withPlacementLocks.mockImplementation(
      async (_placements, operation) => operation(),
    );
    mockAdvertisementRepository.findScheduleOverlaps.mockImplementation(async (
      placement,
      startDate,
      endDate,
      excludeId,
    ) => bookingReservations.filter((reservation) => (
      reservation.placement === placement &&
      reservation._id !== excludeId &&
      new Date(reservation.startDate).getTime() < new Date(endDate).getTime() &&
      new Date(reservation.endDate).getTime() > new Date(startDate).getTime()
    )));
    mockSystemSettingRepository.findByKey.mockImplementation(async (key) => (
      key === 'advertisement_package_prices'
        ? { key, value: settingValue }
        : null
    ));
  });

  describe('Scheduling lifecycle', () => {
    test('completes expired ads, activates due campaigns, and releases stale bookings', async () => {
      mockAdvertisementRepository.findExpiredActive.mockResolvedValue([{ _id: 'expired-ad' }]);
      mockAdvertisementRepository.markExpired.mockResolvedValue({ _id: 'expired-ad' });
      mockAdvertisementRepository.findScheduledReadyToStart.mockResolvedValue([{ _id: 'scheduled-ad' }]);
      mockAdvertisementRepository.markScheduledActive.mockResolvedValue({ _id: 'scheduled-ad' });
      mockAdvertisementRepository.expirePendingBookings.mockResolvedValue([{
        _id: 'stale-ad',
        placement: 'feed',
        paymentStatus: 'unpaid',
        paymentId: null,
      }]);
      mockAdvertisementRepository.markPendingBookingExpired.mockResolvedValue({ _id: 'stale-ad' });
      mockPlatformAdvertisementRepository.expireActive.mockResolvedValue(0);

      const result = await advertisementService.expireAdvertisements();

      expect(mockAdvertisementRepository.markExpired).toHaveBeenCalledWith('expired-ad');
      expect(mockAdvertisementRepository.markScheduledActive).toHaveBeenCalledWith('scheduled-ad');
      expect(mockAdvertisementRepository.markPendingBookingExpired).toHaveBeenCalledWith(
        'stale-ad',
        'unpaid',
      );
      expect(result).toMatchObject({
        completed: 1,
        activated: 1,
        releasedPending: 1,
      });
    });
  });

  describe('Public Endpoints', () => {
    test('GET /api/v1/advertisements/active returns active ads', async () => {
      mockAdvertisementRepository.findActive.mockResolvedValue({
        items: [{ ...mockAdvertisement, status: 'active' }],
        total: 1,
        page: 1,
        limit: 20,
      });

      const response = await request(app).get('/api/v1/advertisements/active');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.meta.page).toBe(1);
    });

    test('falls back to an active platform ad when no paid ad is eligible', async () => {
      mockAdvertisementRepository.findActive.mockResolvedValue({
        items: [],
        total: 0,
        page: 1,
        limit: 20,
      });
      mockPlatformAdvertisementRepository.findEligible.mockResolvedValue([
        {
          _id: mockAdId,
          title: 'Platform campaign',
          description: 'A platform-owned placement.',
          targetUrl: 'https://example.com',
          imageUrl: null,
          placement: 'feed',
          status: 'active',
          startsAt: new Date(Date.now() - 1000),
          endsAt: new Date(Date.now() + 100000),
          impressions: 0,
          clicks: 0,
        },
      ]);

      const response = await request(app).get('/api/v1/advertisements/active?placement=feed');

      expect(response.status).toBe(200);
      expect(response.body.data[0].source).toBe('platform');
      expect(mockPlatformAdvertisementRepository.findEligible).toHaveBeenCalledWith(
        expect.objectContaining({ placement: 'feed' }),
      );
    });

    test('POST /api/v1/advertisements/:id/impression records impression', async () => {
      mockAdvertisementRepository.findById.mockResolvedValue({
        ...mockAdvertisement,
        status: 'active',
        paymentStatus: 'verified',
        approvedAt: null,
        startDate: new Date(Date.now() - 10000),
        endDate: new Date(Date.now() + 100000),
      });
      mockAdvertisementTrackingEvent.create.mockResolvedValue({});
      mockAdvertisementRepository.incrementTracking.mockResolvedValue({
        ...mockAdvertisement,
        impressions: 1,
      });

      const response = await request(app).post(
        `/api/v1/advertisements/${mockAdId}/impression`,
      ).send({ visitorId: 'test-visitor-123' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.recorded).toBe(true);
    });

    test('POST /api/v1/advertisements/:id/click records click', async () => {
      mockAdvertisementRepository.findById.mockResolvedValue({
        ...mockAdvertisement,
        status: 'active',
        paymentStatus: 'verified',
        approvedAt: new Date(),
        startDate: new Date(Date.now() - 10000),
        endDate: new Date(Date.now() + 100000),
      });
      mockAdvertisementTrackingEvent.create.mockResolvedValue({});
      mockAdvertisementRepository.incrementTracking.mockResolvedValue({
        ...mockAdvertisement,
        clicks: 1,
      });

      const response = await request(app).post(
        `/api/v1/advertisements/${mockAdId}/click`,
      ).send({ visitorId: 'test-visitor-123' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.recorded).toBe(true);
    });
  });

  describe('Authenticated Advertiser Endpoints', () => {
    test('POST /api/v1/advertisements creates an ad with 201', async () => {
      mockAdvertisementRepository.findById.mockResolvedValue(mockAdvertisement);
      mockAdvertisementRepository.create.mockResolvedValue(mockAdvertisement);

      const response = await request(app)
        .post('/api/v1/advertisements')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Senior Developer Bootcamp',
          description: 'Join our comprehensive training program today.',
          targetUrl: 'https://example.com/bootcamp',
          packageDays: 7,
          placement: 'feed',
          startDate: new Date(Date.now() + 86400000).toISOString(),
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data._id).toBe(mockAdId);
      expect(mockAdvertisementRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          budget: 102,
          baseBudget: 120,
          proDiscountPercent: 15,
          discountAmount: 18,
          currency: 'ETB',
          packageDays: 7,
          paymentStatus: 'unpaid',
          status: 'pending_payment',
        }),
      );
    });

    test('rejects Free campaign creation before creating an advertisement', async () => {
      const error = new Error('This feature requires an active Pro subscription.');
      error.statusCode = 403;
      error.code = 'PRO_FEATURE_REQUIRED';
      mockFeatureAccessService.requireProFeature.mockRejectedValue(error);

      const response = await request(app)
        .post('/api/v1/advertisements')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Senior Developer Bootcamp',
          description: 'Join our comprehensive training program today.',
          targetUrl: 'https://example.com/bootcamp',
          packageDays: 7,
          placement: 'feed',
          startDate: new Date(Date.now() + 86400000).toISOString(),
        });

      expect(response.status).toBe(403);
      expect(mockAdvertisementRepository.create).not.toHaveBeenCalled();
    });

    test('POST /api/v1/advertisements rejects legacy placement choices for new ads', async () => {
      const response = await request(app)
        .post('/api/v1/advertisements')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Senior Developer Bootcamp',
          description: 'Join our comprehensive training program today.',
          targetUrl: 'https://example.com/bootcamp',
          packageDays: 7,
          placement: 'network',
          startDate: new Date(Date.now() + 86400000).toISOString(),
        });

      expect(response.status).toBe(400);
      expect(mockAdvertisementRepository.create).not.toHaveBeenCalled();
    });

    test('rejects an overlapping booking for an exclusive placement and suggests dates', async () => {
      const startDate = new Date(Date.now() + 86400000);
      bookingReservations.push({
        ...mockAdvertisement,
        startDate,
        endDate: new Date(startDate.getTime() + 7 * 86400000),
      });

      const response = await request(app)
        .get('/api/v1/advertisements/availability')
        .query({ placement: 'feed', startDate: startDate.toISOString().slice(0, 10), packageDays: 7 })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.available).toBe(false);
      expect(response.body.data.alternatives.length).toBeGreaterThan(0);
    });

    test('allows adjacent non-overlapping dates and shared capacity below its limit', async () => {
      const startDate = new Date(`${new Date(Date.now() + 86400000).toISOString().slice(0, 10)}T00:00:00.000Z`);
      const existingStart = new Date(startDate.getTime() - 7 * 86400000);
      packageCapacities.feed = { type: 'shared', maxAds: 2 };
      bookingReservations.push({
        ...mockAdvertisement,
        startDate: existingStart,
        endDate: startDate,
      });

      const response = await request(app)
        .get('/api/v1/advertisements/availability')
        .query({ placement: 'feed', startDate: startDate.toISOString().slice(0, 10), packageDays: 7 })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.available).toBe(true);
      expect(response.body.data.peakOccupancy).toBe(0);
    });

    test('serializes simultaneous bookings so only one exclusive booking succeeds', async () => {
      const startDate = new Date(Date.now() + 86400000);
      let nextId = 1;
      mockAdvertisementRepository.create.mockImplementation(async (payload) => {
        const reservation = {
          ...payload,
          _id: `507f1f77bcf86cd7994390${String(nextId++).padStart(2, '0')}`,
          createdAt: new Date(),
        };
        bookingReservations.push(reservation);
        return reservation;
      });
      const makeBooking = () => request(app)
        .post('/api/v1/advertisements')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Senior Developer Bootcamp',
          description: 'Join our comprehensive training program today.',
          targetUrl: 'https://example.com/bootcamp',
          packageDays: 7,
          placement: 'feed',
          startDate: startDate.toISOString().slice(0, 10),
        });

      const responses = await Promise.all([makeBooking(), makeBooking()]);

      expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    });

    test('rechecks capacity when an unpaid campaign changes placement', async () => {
      const startDate = new Date(Date.now() + 86400000);
      mockAdvertisementRepository.findById.mockResolvedValue({
        ...mockAdvertisement,
        status: 'pending_payment',
        paymentStatus: 'unpaid',
        startDate,
        endDate: new Date(startDate.getTime() + 7 * 86400000),
      });
      bookingReservations.push({
        ...mockAdvertisement,
        _id: 'other-jobs-ad',
        placement: 'jobs',
        status: 'active',
        paymentStatus: 'verified',
        startDate,
        endDate: new Date(startDate.getTime() + 7 * 86400000),
      });

      const response = await request(app)
        .patch(`/api/v1/advertisements/${mockAdId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ placement: 'jobs' });

      expect(response.status).toBe(409);
      expect(mockAdvertisementRepository.updateById).not.toHaveBeenCalled();
    });

    test('does not accept an advertiser-supplied campaign price', async () => {
      mockAdvertisementRepository.create.mockResolvedValue(mockAdvertisement);
      const response = await request(app)
        .post('/api/v1/advertisements')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Senior Developer Bootcamp',
          description: 'Join our comprehensive training program today.',
          targetUrl: 'https://example.com/bootcamp',
          packageDays: 7,
          budget: 1,
          placement: 'feed',
          startDate: new Date(Date.now() + 86400000).toISOString(),
        });

      expect(response.status).toBe(201);
      expect(mockAdvertisementRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ budget: 102, baseBudget: 120, discountAmount: 18 }),
      );
      expect(mockAdvertisementRepository.create).not.toHaveBeenCalledWith(
        expect.objectContaining({ budget: 1 }),
      );
    });

    test('initializes checkout with the server-stored campaign amount', async () => {
      mockAdvertisementRepository.findById.mockResolvedValue(mockAdvertisement);
      mockPaymentService.initializePayment.mockResolvedValue({
        _id: '507f1f77bcf86cd799439099',
        txRef: 'ad-payment-ref',
        checkoutUrl: 'https://checkout.chapa.co/test',
        amount: 5000,
        currency: 'ETB',
      });

      const response = await request(app)
        .post(`/api/v1/advertisements/${mockAdId}/checkout`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({});

      expect(response.status).toBe(200);
      expect(response.body.data.checkoutUrl).toContain('checkout.chapa.co');
      expect(mockPaymentService.initializePayment).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: mockAdvertisement.budget,
          currency: mockAdvertisement.currency,
          paymentType: 'advertisement',
          metadata: expect.objectContaining({ advertisementId: mockAdId }),
        }),
      );
    });

    test('GET /api/v1/advertisements lists advertiser ads with pagination', async () => {
      mockAdvertisementRepository.findByAdvertiser.mockResolvedValue({
        items: [mockAdvertisement],
        total: 1,
        page: 1,
        limit: 20,
      });

      const response = await request(app)
        .get('/api/v1/advertisements?page=1&limit=20')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.meta.total).toBe(1);
    });

    test('GET /api/v1/advertisements/:id returns single ad', async () => {
      mockAdvertisementRepository.findById.mockResolvedValue({
        ...mockAdvertisement,
        paymentStatus: 'verified',
      });

      const response = await request(app)
        .get(`/api/v1/advertisements/${mockAdId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data._id).toBe(mockAdId);
    });

    test('PATCH /api/v1/advertisements/:id updates draft ad', async () => {
      mockAdvertisementRepository.findById.mockResolvedValue(mockAdvertisement);
      mockAdvertisementRepository.updateById.mockResolvedValue({
        ...mockAdvertisement,
        title: 'Updated Bootcamp Title',
      });

      const response = await request(app)
        .patch(`/api/v1/advertisements/${mockAdId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ title: 'Updated Bootcamp Title' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe('Updated Bootcamp Title');
    });

    test('POST /api/v1/advertisements/:id/submit submits draft ad', async () => {
      mockAdvertisementRepository.findById.mockResolvedValue({
        ...mockAdvertisement,
        paymentStatus: 'verified',
      });
      mockAdvertisementRepository.updateById.mockResolvedValue({
        ...mockAdvertisement,
        status: 'pending_approval',
        paymentStatus: 'verified',
      });

      const response = await request(app)
        .post(`/api/v1/advertisements/${mockAdId}/submit`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('pending_approval');
    });

    test('POST /api/v1/advertisements/:id/pause pauses active ad', async () => {
      mockAdvertisementRepository.findById.mockResolvedValue({
        ...mockAdvertisement,
        status: 'active',
      });
      mockAdvertisementRepository.updateById.mockResolvedValue({
        ...mockAdvertisement,
        status: 'paused',
        paymentStatus: 'verified',
        approvedAt: new Date(),
      });

      const response = await request(app)
        .post(`/api/v1/advertisements/${mockAdId}/pause`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('paused');
    });

    test('POST /api/v1/advertisements/:id/resume resumes paused ad', async () => {
      mockAdvertisementRepository.findById.mockResolvedValue({
        ...mockAdvertisement,
        status: 'paused',
        paymentStatus: 'verified',
        approvedAt: new Date(),
        endDate: new Date(Date.now() + 86400000 * 5),
      });
      mockAdvertisementRepository.updateById.mockResolvedValue({
        ...mockAdvertisement,
        status: 'active',
      });

      const response = await request(app)
        .post(`/api/v1/advertisements/${mockAdId}/resume`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('active');
    });

    test('advertiser activation route is not exposed', async () => {
      const response = await request(app)
        .post(`/api/v1/advertisements/${mockAdId}/activate`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
    });

    test('DELETE /api/v1/advertisements/:id deletes an unpaid campaign', async () => {
      mockAdvertisementRepository.findById.mockResolvedValue(mockAdvertisement);
      mockAdvertisementRepository.deleteById.mockResolvedValue(mockAdvertisement);

      const response = await request(app)
        .delete(`/api/v1/advertisements/${mockAdId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeNull();
    });

    test('advertisers can delete past campaigns', async () => {
      mockAdvertisementRepository.findById.mockResolvedValue({
        ...mockAdvertisement,
        status: 'expired',
        paymentStatus: 'verified',
      });
      mockAdvertisementRepository.deleteById.mockResolvedValue(mockAdvertisement);

      const response = await request(app)
        .delete(`/api/v1/advertisements/${mockAdId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(mockAdvertisementRepository.deleteById).toHaveBeenCalledWith(mockAdId);
    });

    test('advertisers cannot delete live campaigns', async () => {
      mockAdvertisementRepository.findById.mockResolvedValue({
        ...mockAdvertisement,
        status: 'active',
        paymentStatus: 'verified',
      });

      const response = await request(app)
        .delete(`/api/v1/advertisements/${mockAdId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(409);
      expect(mockAdvertisementRepository.deleteById).not.toHaveBeenCalled();
    });

    test('advertisers can delete a pending checkout', async () => {
      mockAdvertisementRepository.findById.mockResolvedValue({
        ...mockAdvertisement,
        paymentStatus: 'pending',
        paymentId: { _id: '507f1f77bcf86cd799439099', status: 'pending' },
      });
      mockPaymentRepository.updateById.mockResolvedValue({});

      const response = await request(app)
        .delete(`/api/v1/advertisements/${mockAdId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(mockPaymentRepository.updateById).toHaveBeenCalledWith(
        '507f1f77bcf86cd799439099',
        { status: 'failed', verificationStatus: 'failed' },
      );
      expect(mockAdvertisementRepository.deleteById).toHaveBeenCalledWith(mockAdId);
    });

    test('advertisers cannot delete an active campaign with pending payment', async () => {
      mockAdvertisementRepository.findById.mockResolvedValue({
        ...mockAdvertisement,
        status: 'active',
        paymentStatus: 'pending',
      });

      const response = await request(app)
        .delete(`/api/v1/advertisements/${mockAdId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(409);
      expect(mockAdvertisementRepository.deleteById).not.toHaveBeenCalled();
    });

    test('advertisers cannot delete another advertiser campaign', async () => {
      const anotherAdvertiserId = '507f1f77bcf86cd799439099';
      mockAdvertisementRepository.findById.mockResolvedValue({
        ...mockAdvertisement,
        advertiser: anotherAdvertiserId,
        advertiserId: anotherAdvertiserId,
      });

      const response = await request(app)
        .delete(`/api/v1/advertisements/${mockAdId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(403);
      expect(mockAdvertisementRepository.deleteById).not.toHaveBeenCalled();
    });

    test('advertisers cannot delete campaigns pending approval', async () => {
      mockAdvertisementRepository.findById.mockResolvedValue({
        ...mockAdvertisement,
        status: 'pending_approval',
        paymentStatus: 'verified',
      });

      const response = await request(app)
        .delete(`/api/v1/advertisements/${mockAdId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(409);
      expect(mockAdvertisementRepository.deleteById).not.toHaveBeenCalled();
    });
  });
});
