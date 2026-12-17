import { describe, expect, jest, test, beforeEach } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockUserId = '507f1f77bcf86cd799439011';
const mockSubscriptionId = '507f1f77bcf86cd799439077';
const mockPaymentId = '507f1f77bcf86cd799439088';
const mockTxRef = 'job-platform-123456789-subref';

const mockUser = {
  _id: mockUserId,
  firstName: 'Subscription',
  lastName: 'User',
  email: 'subscriber@example.com',
  role: 'employer',
  status: 'active',
  emailVerified: true,
  tokenVersion: 0,
};

const mockSubscription = {
  _id: mockSubscriptionId,
  user: mockUserId,
  userId: mockUserId,
  plan: 'pro',
  billingCycle: 'monthly',
  amount: 500,
  currency: 'ETB',
  status: 'active',
  startDate: new Date(),
  endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  txRef: mockTxRef,
  payment: mockPaymentId,
  paymentId: mockPaymentId,
  checkoutUrl: 'https://checkout.chapa.co/checkout/web/test',
  createdAt: new Date(),
};

const mockPayment = {
  _id: mockPaymentId,
  user: mockUserId,
  userId: mockUserId,
  amount: 500,
  currency: 'ETB',
  txRef: mockTxRef,
  status: 'successful',
  verificationStatus: 'verified',
  paymentType: 'subscription',
};

const mockUserRepository = {
  findById: jest.fn(),
};

const mockSubscriptionRepository = {
  create: jest.fn(),
  findById: jest.fn(),
  findByIdForUser: jest.fn(),
  findActiveByUser: jest.fn(),
  findLatestByUser: jest.fn(),
  findByPayment: jest.fn(),
  findByTxRef: jest.fn(),
  findByUser: jest.fn(),
  countByUser: jest.fn(),
  updateById: jest.fn(),
  cancelById: jest.fn(),
};

const mockPaymentService = {
  initializePayment: jest.fn(),
  verifyPayment: jest.fn(),
};

const mockPaymentRepository = {
  findById: jest.fn(),
};

const mockFeatureAccessService = {
  getPlanConfig: jest.fn().mockResolvedValue({
    free: { amount: 0, currency: 'ETB', durationDays: 30, features: {}, limits: {} },
    pro: {
      enabled: true,
      currency: 'ETB',
      prices: { monthly: 500, yearly: 4800 },
      durations: { monthly: 30, yearly: 365 },
      features: {},
      limits: {},
    },
  }),
  getPlans: jest.fn().mockResolvedValue([
    { name: 'free', amount: 0, currency: 'ETB', durationDays: 30, billingCycle: 'monthly' },
    { name: 'pro', amount: 500, currency: 'ETB', durationDays: 30, billingCycle: 'monthly' },
    { name: 'pro', amount: 4800, currency: 'ETB', durationDays: 365, billingCycle: 'yearly' },
  ]),
  getAccess: jest.fn().mockResolvedValue({
    plan: 'free',
    features: {},
    limits: {},
    usage: {},
  }),
};

jest.unstable_mockModule(
  '../../../src/repositories/user.repository.js',
  () => ({ default: mockUserRepository })
);

jest.unstable_mockModule(
  '../../../src/repositories/subscription.repository.js',
  () => ({ default: mockSubscriptionRepository })
);

jest.unstable_mockModule(
  '../../../src/repositories/payment.repository.js',
  () => ({ default: mockPaymentRepository })
);

jest.unstable_mockModule(
  '../../../src/services/payment.service.js',
  () => ({ default: mockPaymentService })
);

jest.unstable_mockModule(
  '../../../src/services/featureAccess.service.js',
  () => ({ default: mockFeatureAccessService })
);

const { default: app } = await import('../../../src/app.js');
const { default: env } = await import('../../../src/config/env.js');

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
  }
);

describe('Subscription API Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/v1/subscriptions/plans', () => {
    test('should return public plan configuration without authentication', async () => {
      const res = await request(app)
        .get('/api/v1/subscriptions/plans');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.plans).toHaveLength(3);
    });

    test('should return available plans list with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);

      const res = await request(app)
        .get('/api/v1/subscriptions/plans')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.plans)).toBe(true);
      expect(res.body.data.plans).toHaveLength(3);
      expect(res.body.data.plans).toEqual(expect.arrayContaining([
        expect.objectContaining({
          name: 'free',
          amount: 0,
          durationDays: 30,
        }),
        expect.objectContaining({
          name: 'pro',
          amount: 500,
          durationDays: 30,
          billingCycle: 'monthly',
        }),
        expect.objectContaining({
          name: 'pro',
          amount: 4800,
          durationDays: 365,
          billingCycle: 'yearly',
        }),
      ]));
    });
  });

  describe('GET /api/v1/subscriptions/access', () => {
    test('returns the current plan and remaining usage limits', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockFeatureAccessService.getAccess.mockResolvedValue({
        plan: 'free',
        features: {},
        limits: { jobMatches: 3, askAi: 3 },
        usage: { askAi: { used: 1, limit: 3, remaining: 2 } },
      });

      const res = await request(app)
        .get('/api/v1/subscriptions/access')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({
        plan: 'free',
        usage: { askAi: { used: 1, limit: 3, remaining: 2 } },
      });
    });
  });

  describe('GET /api/v1/subscriptions/current', () => {
    test('should return current subscription with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockSubscriptionRepository.findActiveByUser.mockResolvedValue(mockSubscription);

      const res = await request(app)
        .get('/api/v1/subscriptions/current')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data._id).toBe(mockSubscriptionId);
    });
  });

  describe('GET /api/v1/subscriptions/history', () => {
    test('should return paginated subscription history with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockSubscriptionRepository.findByUser.mockResolvedValue([mockSubscription]);
      mockSubscriptionRepository.countByUser.mockResolvedValue(1);

      const res = await request(app)
        .get('/api/v1/subscriptions/history?page=1&limit=10')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.meta.total).toBe(1);
    });
  });

  describe('POST /api/v1/subscriptions', () => {
    test('should create subscription and initialize payment with 201', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockSubscriptionRepository.findActiveByUser.mockResolvedValue(null);
      mockSubscriptionRepository.create.mockResolvedValue({
        ...mockSubscription,
        status: 'pending',
      });
      mockPaymentService.initializePayment.mockResolvedValue({
        _id: mockPaymentId,
        txRef: mockTxRef,
        checkoutUrl: 'https://checkout.chapa.co/checkout/web/test',
      });
      mockSubscriptionRepository.updateById.mockResolvedValue({
        ...mockSubscription,
        status: 'pending',
        checkoutUrl: 'https://checkout.chapa.co/checkout/web/test',
      });

      const res = await request(app)
        .post('/api/v1/subscriptions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          plan: 'pro',
          billingCycle: 'monthly',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.checkoutUrl).toBe('https://checkout.chapa.co/checkout/web/test');
      expect(mockSubscriptionRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          plan: 'pro',
          billingCycle: 'monthly',
          amount: 500,
          durationDays: 30,
        }),
      );
      expect(mockPaymentService.initializePayment).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 500 }),
      );
    });

    test('should initialize a yearly Pro subscription at the yearly price', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockSubscriptionRepository.findActiveByUser.mockResolvedValue(null);
      mockSubscriptionRepository.create.mockResolvedValue({
        ...mockSubscription,
        billingCycle: 'yearly',
        amount: 4800,
        durationDays: 365,
        status: 'pending',
      });
      mockPaymentService.initializePayment.mockResolvedValue({
        _id: mockPaymentId,
        txRef: mockTxRef,
        checkoutUrl: 'https://checkout.chapa.co/checkout/web/test',
      });
      mockSubscriptionRepository.updateById.mockResolvedValue({
        ...mockSubscription,
        billingCycle: 'yearly',
        amount: 4800,
        durationDays: 365,
        status: 'pending',
      });

      const res = await request(app)
        .post('/api/v1/subscriptions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          plan: 'pro',
          billingCycle: 'yearly',
        });

      expect(res.status).toBe(201);
      expect(mockSubscriptionRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          plan: 'pro',
          billingCycle: 'yearly',
          amount: 4800,
          durationDays: 365,
        }),
      );
      expect(mockPaymentService.initializePayment).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: 4800,
          description: 'pro yearly subscription',
        }),
      );
    });

    test('should reject invalid plan with 400', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);

      const res = await request(app)
        .post('/api/v1/subscriptions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          plan: 'invalid_tier',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject non-Pro plan tiers', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);

      const res = await request(app)
        .post('/api/v1/subscriptions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          plan: 'enterprise',
          billingCycle: 'yearly',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject unsupported billing cycles', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);

      const res = await request(app)
        .post('/api/v1/subscriptions')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          plan: 'pro',
          billingCycle: 'quarterly',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/subscriptions/verify', () => {
    test('should verify and activate subscription with 200 via POST body', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockPaymentService.verifyPayment.mockResolvedValue(mockPayment);
      mockSubscriptionRepository.findByPayment.mockResolvedValue(mockSubscription);
      mockPaymentRepository.findById.mockResolvedValue(mockPayment);
      mockSubscriptionRepository.updateById.mockResolvedValue({
        ...mockSubscription,
        status: 'active',
      });

      const res = await request(app)
        .post('/api/v1/subscriptions/verify')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ txRef: mockTxRef });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.payment).toBeDefined();
    });

    test('should reject verification with 400 when txRef is missing in body', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);

      const res = await request(app)
        .post('/api/v1/subscriptions/verify')
        .set('Authorization', `Bearer ${authToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('does not activate a subscription before the provider reports payment success', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockPaymentService.verifyPayment.mockResolvedValue({
        ...mockPayment,
        status: 'pending',
      });

      const res = await request(app)
        .post('/api/v1/subscriptions/verify')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ txRef: mockTxRef });

      expect(res.status).toBe(200);
      expect(res.body.data.subscription).toBeNull();
      expect(mockPaymentRepository.findById).not.toHaveBeenCalled();
      expect(mockSubscriptionRepository.updateById).not.toHaveBeenCalled();
    });

    test('does not allow a user to verify another user subscription payment', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockPaymentService.verifyPayment.mockResolvedValue({
        ...mockPayment,
        userId: '507f1f77bcf86cd799439099',
      });

      const res = await request(app)
        .post('/api/v1/subscriptions/verify')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ txRef: mockTxRef });

      expect(res.status).toBe(404);
      expect(mockSubscriptionRepository.updateById).not.toHaveBeenCalled();
    });

    test('should reject GET /api/v1/subscriptions/verify with 400 (not a valid ObjectId for /:subscriptionId)', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);

      const res = await request(app)
        .get(`/api/v1/subscriptions/verify?txRef=${mockTxRef}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/subscriptions/:subscriptionId', () => {
    test('should return subscription details with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockSubscriptionRepository.findByIdForUser.mockResolvedValue(mockSubscription);

      const res = await request(app)
        .get(`/api/v1/subscriptions/${mockSubscriptionId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data._id).toBe(mockSubscriptionId);
    });

    test('should return 404 if subscription not found', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockSubscriptionRepository.findByIdForUser.mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/v1/subscriptions/${mockSubscriptionId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('PATCH /api/v1/subscriptions/:subscriptionId/cancel', () => {
    test('should cancel active subscription with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockSubscriptionRepository.findByIdForUser.mockResolvedValue(mockSubscription);
      mockSubscriptionRepository.cancelById.mockResolvedValue({
        ...mockSubscription,
        status: 'cancelled',
      });

      const res = await request(app)
        .patch(`/api/v1/subscriptions/${mockSubscriptionId}/cancel`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('cancelled');
    });

    test('should also support POST /api/v1/subscriptions/:subscriptionId/cancel with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockSubscriptionRepository.findByIdForUser.mockResolvedValue(mockSubscription);
      mockSubscriptionRepository.cancelById.mockResolvedValue({
        ...mockSubscription,
        status: 'cancelled',
      });

      const res = await request(app)
        .post(`/api/v1/subscriptions/${mockSubscriptionId}/cancel`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
