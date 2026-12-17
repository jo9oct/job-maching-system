import { describe, expect, jest, test, beforeEach } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';

const mockUserId = '507f1f77bcf86cd799439011';
const mockPaymentId = '507f1f77bcf86cd799439088';
const mockTxRef = 'job-platform-123456789-abcdef';

const mockUser = {
  _id: mockUserId,
  firstName: 'Test',
  lastName: 'User',
  email: 'test@example.com',
  role: 'employer',
  status: 'active',
  emailVerified: true,
  tokenVersion: 0,
};

const mockPayment = {
  _id: mockPaymentId,
  user: mockUserId,
  userId: mockUserId,
  amount: 500,
  currency: 'ETB',
  txRef: mockTxRef,
  paymentType: 'other',
  status: 'pending',
  verificationStatus: 'pending',
  checkoutUrl: 'https://checkout.chapa.co/checkout/web/test',
  createdAt: new Date(),
};

const mockUserRepository = {
  findById: jest.fn(),
};

const mockPaymentRepository = {
  create: jest.fn(),
  findById: jest.fn(),
  findByIdForUser: jest.fn(),
  findByTxRef: jest.fn(),
  findByUser: jest.fn(),
  countByUser: jest.fn(),
  updateById: jest.fn(),
  updateByTxRef: jest.fn(),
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
const mockSystemSettingRepository = {
  findByKey: jest.fn(async (key) => (
    key === 'advertisement_package_prices'
      ? { key, value: { prices: packagePrices, capacities: packageCapacities } }
      : null
  )),
};

const mockAdvertisementId = '507f1f77bcf86cd799439099';
const mockAdvertisement = {
  _id: mockAdvertisementId,
  advertiserId: mockUserId,
  placement: 'feed',
  budget: 500,
  currency: 'ETB',
  status: 'pending_payment',
  paymentStatus: 'unpaid',
  packageDays: 7,
  startDate: new Date(Date.now() + 86400000),
  endDate: new Date(Date.now() + 8 * 86400000),
};
const mockAdvertisementModel = {
  findById: jest.fn(),
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
};
const mockAdvertisementRepository = {
  withPlacementLock: jest.fn(async (_placement, operation) => operation()),
  findScheduleOverlaps: jest.fn(async () => []),
};

const mockChapaProvider = {
  initializeTransaction: jest.fn(),
  verifyTransaction: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/repositories/user.repository.js',
  () => ({ default: mockUserRepository })
);

jest.unstable_mockModule(
  '../../../src/repositories/payment.repository.js',
  () => ({ default: mockPaymentRepository })
);

jest.unstable_mockModule(
  '../../../src/providers/chapa.provider.js',
  () => ({ default: mockChapaProvider })
);

jest.unstable_mockModule(
  '../../../src/models/Advertisement.js',
  () => ({ default: mockAdvertisementModel })
);

jest.unstable_mockModule(
  '../../../src/repositories/advertisement.repository.js',
  () => ({ default: mockAdvertisementRepository })
);

jest.unstable_mockModule(
  '../../../src/repositories/systemSetting.repository.js',
  () => ({ default: mockSystemSettingRepository })
);

const { default: app } = await import('../../../src/app.js');
const { default: env } = await import('../../../src/config/env.js');
const { default: chapaConfig } = await import('../../../src/config/chapa.js');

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

describe('Payment API Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSystemSettingRepository.findByKey.mockImplementation(async (key) => (
      key === 'advertisement_package_prices'
        ? { key, value: { prices: packagePrices, capacities: packageCapacities } }
        : null
    ));
    mockAdvertisementRepository.withPlacementLock.mockImplementation(
      async (_placement, operation) => operation(),
    );
    mockAdvertisementModel.findById.mockReturnValue({
      select: jest.fn().mockResolvedValue(mockAdvertisement),
    });
  });

  describe('POST /api/v1/payments/initialize', () => {
    test('should initialize payment and return checkoutUrl with 201', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockPaymentRepository.findByTxRef.mockResolvedValue(null);
      mockPaymentRepository.create.mockResolvedValue(mockPayment);
      mockChapaProvider.initializeTransaction.mockResolvedValue({
        status: 'success',
        message: 'Hosted Link',
        data: {
          checkout_url: 'https://checkout.chapa.co/checkout/web/test',
        },
      });
      mockPaymentRepository.updateById.mockResolvedValue({
        ...mockPayment,
        checkoutUrl: 'https://checkout.chapa.co/checkout/web/test',
      });

      const res = await request(app)
        .post('/api/v1/payments/initialize')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          amount: 500,
          currency: 'ETB',
          phoneNumber: '0912345678',
          description: 'Payment for subscription',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
      expect(res.body.data.checkoutUrl).toBe('https://checkout.chapa.co/checkout/web/test');
    });

    test('sanitizes payment descriptions before sending them to Chapa', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockPaymentRepository.findByTxRef.mockResolvedValue(null);
      mockPaymentRepository.create.mockResolvedValue(mockPayment);
      mockChapaProvider.initializeTransaction.mockResolvedValue({
        status: 'success',
        message: 'Hosted Link',
        data: {
          checkout_url: 'https://checkout.chapa.co/checkout/web/test',
        },
      });
      mockPaymentRepository.updateById.mockResolvedValue(mockPayment);

      const res = await request(app)
        .post('/api/v1/payments/initialize')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          amount: 500,
          currency: 'ETB',
          description: 'Sponsored Ad: "50% off" / Summer (2026)!',
        });

      expect(res.status).toBe(201);
      const providerPayload = mockChapaProvider.initializeTransaction.mock.calls[0][0];
      expect(providerPayload.customization.description).toBe('Sponsored Ad 50 off Summer 2026');
      expect(providerPayload.customization.description).toMatch(/^[A-Za-z0-9._ -]+$/);
    });

    test('returns advertisement checkout to the site with its transaction reference', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockAdvertisementModel.findOne.mockResolvedValue(mockAdvertisement);
      mockAdvertisementModel.findOneAndUpdate.mockResolvedValue(mockAdvertisement);
      mockPaymentRepository.findByTxRef.mockResolvedValue(null);
      mockPaymentRepository.create.mockResolvedValue(mockPayment);
      mockChapaProvider.initializeTransaction.mockResolvedValue({
        status: 'success',
        message: 'Hosted Link',
        data: {
          checkout_url: 'https://checkout.chapa.co/checkout/web/test',
        },
      });
      mockPaymentRepository.updateById.mockResolvedValue({
        ...mockPayment,
        checkoutUrl: 'https://checkout.chapa.co/checkout/web/test',
      });

      const res = await request(app)
        .post('/api/v1/payments/initialize')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          amount: 500,
          currency: 'ETB',
          paymentType: 'advertisement',
          metadata: { advertisementId: mockAdvertisementId },
        });

      expect(res.status).toBe(201);
      const providerPayload = mockChapaProvider.initializeTransaction.mock.calls[0][0];
      const returnUrl = new URL(providerPayload.return_url);
      expect(returnUrl.pathname).toBe('/payment/return');
      expect(returnUrl.searchParams.get('tx_ref')).toBe(providerPayload.tx_ref);
      expect(returnUrl.searchParams.get('payment_type')).toBe('advertisement');
    });

    test('should format Chapa validation error objects properly and not return [object Object]', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockPaymentRepository.findByTxRef.mockResolvedValue(null);
      mockPaymentRepository.create.mockResolvedValue(mockPayment);
      mockPaymentRepository.updateById.mockResolvedValue(mockPayment);

      const chapaError = new Error('Request failed with status code 400');
      chapaError.response = {
        status: 400,
        data: {
          status: 'failed',
          message: {
            email: ['The email field must be a valid email address.'],
            phone_number: ['The phone number must be 10 digits.'],
          },
        },
      };
      mockChapaProvider.initializeTransaction.mockRejectedValue(chapaError);

      const res = await request(app)
        .post('/api/v1/payments/initialize')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          amount: 500,
          currency: 'ETB',
        });

      expect(res.status).toBe(502);
      expect(res.body.success).toBe(false);
      expect(res.body.message).not.toBe('[object Object]');
      expect(res.body.message).toContain('email: The email field must be a valid email address.');
      expect(res.body.message).toContain('phone_number: The phone number must be 10 digits.');
    });

    test('should reject invalid amount with 400', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);

      const res = await request(app)
        .post('/api/v1/payments/initialize')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          amount: -10,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/payments', () => {
    test('should return paginated payments for the user with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockPaymentRepository.findByUser.mockResolvedValue([mockPayment]);
      mockPaymentRepository.countByUser.mockResolvedValue(1);

      const res = await request(app)
        .get('/api/v1/payments?page=1&limit=10')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.meta.total).toBe(1);
    });
  });

  describe('GET /api/v1/payments/verify/:txRef', () => {
    test('should verify payment successfully and return 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockPaymentRepository.findByTxRef.mockResolvedValue(mockPayment);
      mockChapaProvider.verifyTransaction.mockResolvedValue({
        status: 'success',
        data: {
          status: 'success',
          amount: '500',
          currency: 'ETB',
          reference: 'CHAPA-REF-12345',
          method: 'telebirr',
        },
      });
      mockPaymentRepository.updateByTxRef.mockResolvedValue({
        ...mockPayment,
        status: 'successful',
        verificationStatus: 'verified',
      });

      const res = await request(app)
        .get(`/api/v1/payments/verify/${mockTxRef}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('successful');
      expect(res.body.data.verificationStatus).toBe('verified');
    });

    test('should verify payment via query string ?txRef= with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockPaymentRepository.findByTxRef.mockResolvedValue(mockPayment);
      mockChapaProvider.verifyTransaction.mockResolvedValue({
        status: 'success',
        data: {
          status: 'success',
          amount: '500',
          currency: 'ETB',
          reference: 'CHAPA-REF-12345',
        },
      });
      mockPaymentRepository.updateByTxRef.mockResolvedValue({
        ...mockPayment,
        status: 'successful',
      });

      const res = await request(app)
        .get(`/api/v1/payments/verify?txRef=${mockTxRef}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('marks cancelled advertisement payments failed so checkout can be retried', async () => {
      const adPayment = {
        ...mockPayment,
        paymentType: 'advertisement',
        metadata: { advertisementId: mockAdvertisementId },
      };
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockPaymentRepository.findByTxRef.mockResolvedValue(adPayment);
      mockChapaProvider.verifyTransaction.mockResolvedValue({
        status: 'success',
        data: {
          status: 'cancelled',
          amount: '500',
          currency: 'ETB',
          reference: 'CHAPA-REF-CANCELLED',
        },
      });
      mockPaymentRepository.updateByTxRef.mockResolvedValue({
        ...adPayment,
        status: 'cancelled',
        verificationStatus: 'failed',
      });
      mockAdvertisementModel.findOneAndUpdate.mockResolvedValue(mockAdvertisement);

      const res = await request(app)
        .get(`/api/v1/payments/verify/${mockTxRef}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(mockAdvertisementModel.findOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ _id: mockAdvertisementId, status: 'pending_payment' }),
        { $set: { paymentStatus: 'failed', status: 'payment_failed', checkoutAttemptId: null } },
      );
    });

    test('confirms paid ad bookings under a placement lock and flags a late conflict', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      const adPayment = {
        ...mockPayment,
        paymentType: 'advertisement',
        metadata: { advertisementId: mockAdvertisementId },
      };
      mockPaymentRepository.findByTxRef.mockResolvedValue(adPayment);
      mockChapaProvider.verifyTransaction.mockResolvedValue({
        status: 'success',
        data: {
          status: 'success',
          amount: '500',
          currency: 'ETB',
          reference: 'CHAPA-REF-PAID-AD',
        },
      });
      mockPaymentRepository.updateByTxRef.mockResolvedValue({
        ...adPayment,
        status: 'successful',
        verificationStatus: 'verified',
      });
      mockAdvertisementModel.findOne.mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          ...mockAdvertisement,
          status: 'pending_payment',
          paymentStatus: 'pending',
          paymentId: mockPaymentId,
        }),
      });
      mockAdvertisementModel.findOneAndUpdate.mockResolvedValue(mockAdvertisement);
      mockAdvertisementRepository.findScheduleOverlaps.mockResolvedValue([{
        startDate: mockAdvertisement.startDate,
        endDate: mockAdvertisement.endDate,
      }]);

      const res = await request(app)
        .get(`/api/v1/payments/verify/${mockTxRef}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(mockAdvertisementRepository.withPlacementLock).toHaveBeenCalledWith(
        'feed',
        expect.any(Function),
      );
      expect(mockAdvertisementModel.findOneAndUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ _id: mockAdvertisementId, paymentId: mockPaymentId }),
        { $set: expect.objectContaining({
          paymentStatus: 'verified',
          status: 'pending_approval',
          scheduleConflict: true,
        }) },
      );
    });

    test('should return 404 if transaction ref not found', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockPaymentRepository.findByTxRef.mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/v1/payments/verify/${mockTxRef}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/payments/:paymentId', () => {
    test('should return payment details with 200', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockPaymentRepository.findByIdForUser.mockResolvedValue(mockPayment);

      const res = await request(app)
        .get(`/api/v1/payments/${mockPaymentId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data._id).toBe(mockPaymentId);
    });

    test('should return 404 if payment not found for user', async () => {
      mockUserRepository.findById.mockResolvedValue(mockUser);
      mockPaymentRepository.findByIdForUser.mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/v1/payments/${mockPaymentId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/payments/webhook', () => {
    test('should process valid webhook with signature with 200', async () => {
      const webhookSecret = chapaConfig.webhookSecret || chapaConfig.secretKey || 'testwebhooksecret';

      const payload = {
        tx_ref: mockTxRef,
        status: 'success',
      };

      const rawPayload = JSON.stringify(payload);
      const signature = crypto
        .createHmac('sha256', webhookSecret)
        .update(rawPayload)
        .digest('hex');

      mockPaymentRepository.findByTxRef.mockResolvedValue(mockPayment);
      mockChapaProvider.verifyTransaction.mockResolvedValue({
        status: 'success',
        data: {
          status: 'success',
          amount: '500',
          currency: 'ETB',
          reference: 'CHAPA-REF-12345',
        },
      });
      mockPaymentRepository.updateByTxRef.mockResolvedValue({
        ...mockPayment,
        status: 'successful',
      });

      const res = await request(app)
        .post('/api/v1/payments/webhook')
        .set('x-chapa-signature', signature)
        .send(payload);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should reject invalid signature with 401', async () => {
      const payload = {
        tx_ref: mockTxRef,
        status: 'success',
      };

      const res = await request(app)
        .post('/api/v1/payments/webhook')
        .set('x-chapa-signature', 'invalid_signature_hex')
        .send(payload);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Invalid Chapa webhook signature');
    });

    test('should process webhook without signature in development mode with 200', async () => {
      const payload = {
        tx_ref: mockTxRef,
        status: 'success',
      };

      mockPaymentRepository.findByTxRef.mockResolvedValue(mockPayment);
      mockChapaProvider.verifyTransaction.mockResolvedValue({
        status: 'success',
        data: {
          status: 'success',
          amount: '500',
          currency: 'ETB',
          reference: 'CHAPA-REF-12345',
        },
      });
      mockPaymentRepository.updateByTxRef.mockResolvedValue({
        ...mockPayment,
        status: 'successful',
      });

      const res = await request(app)
        .post('/api/v1/payments/webhook')
        .send(payload);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
