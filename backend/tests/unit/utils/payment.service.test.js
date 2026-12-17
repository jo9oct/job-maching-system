import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockPaymentRepository = {
  findByTxRef: jest.fn(),
  create: jest.fn(),
  updateById: jest.fn(),
};

const mockChapaProvider = {
  initializeTransaction: jest.fn(),
};

const mockPayment = {
  _id: 'payment-id',
  txRef: 'transaction-reference',
  status: 'pending',
};
const originalClientUrl = process.env.CLIENT_URL;

jest.unstable_mockModule('../../../src/repositories/payment.repository.js', () => ({
  default: mockPaymentRepository,
}));

jest.unstable_mockModule('../../../src/providers/chapa.provider.js', () => ({
  default: mockChapaProvider,
}));

jest.unstable_mockModule('../../../src/config/chapa.js', () => ({
  default: {
    callbackUrl: '',
    returnUrl: '',
  },
}));

jest.unstable_mockModule('../../../src/config/env.js', () => ({
  default: { nodeEnv: 'test' },
}));

jest.unstable_mockModule('../../../src/services/platformSettings.service.js', () => ({
  default: { getBillingCurrency: jest.fn() },
}));

jest.unstable_mockModule('../../../src/models/Advertisement.js', () => ({
  default: { findOne: jest.fn(), findOneAndUpdate: jest.fn() },
}));

jest.unstable_mockModule('../../../src/repositories/advertisement.repository.js', () => ({
  default: {},
}));

jest.unstable_mockModule('../../../src/services/advertisementAvailability.service.js', () => ({
  getAvailabilityForRange: jest.fn(),
}));

jest.unstable_mockModule('../../../src/events/payment.events.js', () => ({
  emitPaymentCreated: jest.fn(),
  emitPaymentSuccess: jest.fn(),
  emitPaymentFailed: jest.fn(),
  emitPaymentVerified: jest.fn(),
}));

const { default: paymentService } = await import('../../../src/services/payment.service.js');

describe('Payment Service subscription return URL', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.CLIENT_URL = 'https://app.example.org';
    mockPaymentRepository.findByTxRef.mockResolvedValue(null);
    mockPaymentRepository.create.mockResolvedValue(mockPayment);
    mockPaymentRepository.updateById.mockResolvedValue(mockPayment);
    mockChapaProvider.initializeTransaction.mockResolvedValue({
      status: 'success',
      data: { checkout_url: 'https://checkout.chapa.co/session' },
    });
  });

  afterEach(() => {
    if (originalClientUrl === undefined) {
      delete process.env.CLIENT_URL;
    } else {
      process.env.CLIENT_URL = originalClientUrl;
    }
  });

  test('returns subscription payments to the frontend with the transaction reference', async () => {
    await paymentService.initializePayment({
      user: {
        _id: 'user-id',
        email: 'member@gmail.com',
        firstName: 'Member',
        lastName: 'User',
      },
      amount: 500,
      currency: 'ETB',
      paymentType: 'subscription',
      subscriptionId: 'subscription-id',
    });

    const [payload] = mockChapaProvider.initializeTransaction.mock.calls[0];
    const returnUrl = new URL(payload.return_url);
    expect(returnUrl.origin).toBe('https://app.example.org');
    expect(returnUrl.pathname).toBe('/subscription/payment/return');
    expect(returnUrl.searchParams.get('payment_type')).toBe('subscription');
    expect(returnUrl.searchParams.get('tx_ref')).toBe(payload.tx_ref);
  });
});
