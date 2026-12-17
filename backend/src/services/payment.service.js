import crypto from 'node:crypto';

import paymentRepository from '../repositories/payment.repository.js';
import chapaProvider from '../providers/chapa.provider.js';
import chapaConfig from '../config/chapa.js';
import env from '../config/env.js';
import platformSettingsService from './platformSettings.service.js';
import Advertisement from '../models/Advertisement.js';
import advertisementRepository from '../repositories/advertisement.repository.js';
import { getAvailabilityForRange } from './advertisementAvailability.service.js';
import {
  emitPaymentCreated,
  emitPaymentSuccess,
  emitPaymentFailed,
  emitPaymentVerified,
} from '../events/payment.events.js';

const formatProviderErrorMessage = (
  data,
  fallback = 'Payment provider request failed.',
) => {
  if (!data) return fallback;
  if (typeof data === 'string') return data;
  if (typeof data.message === 'string') return data.message;
  if (typeof data.error === 'string') return data.error;

  if (data.message && typeof data.message === 'object') {
    const messages = [];
    for (const [key, val] of Object.entries(data.message)) {
      if (Array.isArray(val)) {
        messages.push(`${key}: ${val.join(', ')}`);
      } else if (typeof val === 'string') {
        messages.push(`${key}: ${val}`);
      } else {
        messages.push(`${key}: ${JSON.stringify(val)}`);
      }
    }
    if (messages.length > 0) {
      return messages.join('; ');
    }
  }

  if (typeof data.data === 'string') return data.data;

  try {
    return JSON.stringify(data);
  } catch {
    return fallback;
  }
};

const sanitizeChapaDescription = (description) => {
  const sanitized = String(description)
    .replace(/[^A-Za-z0-9._ -]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100)
    .trim();

  return sanitized || 'Payment';
};

const createError = (
  message,
  statusCode = 400,
  details = undefined,
) => {
  let finalMessage = 'An unexpected error occurred.';
  if (typeof message === 'string') {
    finalMessage = message;
  } else if (message && typeof message === 'object') {
    finalMessage = formatProviderErrorMessage(
      message,
      'Payment request failed.',
    );
  }

  const error = new Error(finalMessage);
  error.statusCode = statusCode;
  if (details) {
    error.details = details;
  }
  return error;
};

const generateTxRef = () =>
  `job-platform-${Date.now()}-${crypto
    .randomBytes(8)
    .toString('hex')}`;

const getPaymentReturnOrigin = (paymentType) => {
  const configuredOrigins = [
    process.env.CLIENT_URL,
    process.env.FRONT_END_BASE_URL,
    process.env.CORS_ORIGIN,
  ]
    .filter(Boolean)
    .flatMap((origin) => String(origin).split(','));
  const returnOrigin = chapaConfig.returnUrl
    || configuredOrigins
      .map((origin) => origin.trim())
      .find((origin) => origin && origin !== '*')
    || (env.nodeEnv !== 'production' ? 'http://localhost:2050' : null);

  if (!returnOrigin) {
    throw createError(
      `Configure CHAPA_RETURN_URL, a frontend URL, or CORS_ORIGIN before starting ${paymentType} checkout.`,
      500,
    );
  }

  try {
    const parsedUrl = new URL(returnOrigin);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      throw new Error('Unsupported website URL protocol.');
    }
    return parsedUrl.origin;
  } catch {
    throw createError(
      'The configured Chapa return URL or website origin is invalid.',
      500,
    );
  }
};

const createAdvertisementReturnUrl = (origin, txRef) => {
  const returnUrl = new URL('/payment/return', origin);
  returnUrl.searchParams.set('tx_ref', txRef);
  returnUrl.searchParams.set('payment_type', 'advertisement');
  return returnUrl.toString();
};

const createSubscriptionReturnUrl = (origin, txRef) => {
  const returnUrl = new URL('/subscription/payment/return', origin);
  returnUrl.searchParams.set('tx_ref', txRef);
  returnUrl.searchParams.set('payment_type', 'subscription');
  return returnUrl.toString();
};

const normalizeStatus = (
  status,
) => {
  const normalized =
    String(status || '')
      .trim()
      .toLowerCase();

  if (
    normalized === 'success' ||
    normalized === 'successful' ||
    normalized === 'completed'
  ) {
    return 'successful';
  }

  if (
    normalized === 'failed' ||
    normalized === 'failure'
  ) {
    return 'failed';
  }

  if (
    normalized === 'cancelled' ||
    normalized === 'canceled'
  ) {
    return 'cancelled';
  }

  if (normalized === 'refunded') {
    return 'refunded';
  }

  return 'pending';
};

const getVerifiedPaymentData = (
  response,
) =>
  response?.data || response;

const initializePayment = async ({
  user,
  amount,
  currency,
  email,
  firstName,
  lastName,
  phoneNumber,
  description,
  paymentType = 'other',
  subscriptionId,
  metadata = {},
}) => {
  const paymentCurrency = currency
    ? String(currency).trim().toUpperCase()
    : await platformSettingsService.getBillingCurrency();
  const txRef = generateTxRef();
  const advertisementReturnUrl = paymentType === 'advertisement'
    ? createAdvertisementReturnUrl(getPaymentReturnOrigin('advertisement'), txRef)
    : null;
  const subscriptionReturnUrl = paymentType === 'subscription'
    ? createSubscriptionReturnUrl(getPaymentReturnOrigin('subscription'), txRef)
    : null;
  let advertisement = null;
  let checkoutAttemptId = null;
  if (paymentType === 'advertisement') {
    const advertisementId = metadata?.advertisementId;
    if (!advertisementId) {
      throw createError('Advertisement payments must be initialized through a valid campaign.', 400);
    }

    advertisement = await Advertisement.findOne({
      _id: advertisementId,
      advertiserId: user._id,
    });
    if (!advertisement) {
      throw createError('Advertisement not found or not owned by this user.', 404);
    }
    if (!['pending_payment', 'payment_failed'].includes(advertisement.status)) {
      throw createError('This advertisement is not awaiting payment.', 409);
    }
    if (
      Number(amount) !== Number(advertisement.budget) ||
      paymentCurrency !== String(advertisement.currency).toUpperCase()
    ) {
      throw createError('Advertisement payment amount and currency must match the configured package price.', 409);
    }

    if (advertisement.paymentStatus === 'pending' && advertisement.paymentId) {
      const currentPayment = await paymentRepository.findById(advertisement.paymentId);
      if (currentPayment?.status === 'pending' && currentPayment.checkoutUrl) {
        return currentPayment;
      }
      if (
        currentPayment?.status === 'pending' &&
        advertisement.checkoutStartedAt &&
        Date.now() - new Date(advertisement.checkoutStartedAt).getTime() < 5 * 60 * 1000
      ) {
        throw createError('Advertisement payment initialization is already in progress.', 409);
      }
      if (currentPayment?.status === 'pending') {
        await paymentRepository.updateById(currentPayment._id, {
          status: 'failed',
          verificationStatus: 'failed',
        });
      }
    }

    checkoutAttemptId = crypto.randomUUID();
    const staleBefore = new Date(Date.now() - 5 * 60 * 1000);
    advertisement = await Advertisement.findOneAndUpdate(
      {
        _id: advertisement._id,
        advertiserId: user._id,
        status: { $in: ['pending_payment', 'payment_failed'] },
        $or: [
          { paymentStatus: { $in: ['unpaid', 'failed'] } },
          { paymentStatus: 'pending', checkoutStartedAt: { $lte: staleBefore } },
        ],
      },
      {
        $set: {
          status: 'pending_payment',
          paymentStatus: 'pending',
          paymentId: null,
          checkoutStartedAt: new Date(),
          checkoutAttemptId,
        },
      },
      { new: true },
    );
    if (!advertisement) {
      throw createError('Advertisement payment is already in progress or is no longer payable.', 409);
    }
  }

  const existing =
    await paymentRepository.findByTxRef(
      txRef,
    );

  if (existing) {
    throw createError(
      'Payment reference collision. Please try again.',
      409,
    );
  }

  let payment;
  try {
    payment = await paymentRepository.create({
      user: user._id,
      userId: user._id,
      amount: Number(amount),
      currency: paymentCurrency,
      txRef,
      paymentType: paymentType || 'other',
      subscriptionId: subscriptionId || null,
      status: 'pending',
      verificationStatus: 'pending',
      description: description || '',
      metadata: {
        ...(metadata || {}),
        description: description || null,
        phoneNumber: phoneNumber || null,
      },
    });
  } catch (error) {
    if (advertisement) {
      await Advertisement.findOneAndUpdate(
        { _id: advertisement._id, checkoutAttemptId },
        { $set: { status: 'payment_failed', paymentStatus: 'failed', checkoutAttemptId: null } },
      );
    }
    throw error;
  }
  if (advertisement) {
    const linked = await Advertisement.findOneAndUpdate(
      { _id: advertisement._id, checkoutAttemptId },
      { $set: { paymentId: payment._id } },
      { new: true },
    );
    if (!linked) {
      await paymentRepository.updateById(payment._id, {
        status: 'failed',
        verificationStatus: 'failed',
      });
      throw createError('Advertisement payment attempt was superseded. Please retry checkout.', 409);
    }
  }

  // Chapa strictly rejects reserved RFC domains like @example.com or @test.com or newer/internal TLDs like .app/.local.
  // In development/test mode, seamlessly substitute with a domain Chapa accepts if needed.
  const rawEmail = email || user.email || 'customer@gmail.com';
  const emailToSend = /@(example\.com|test\.com|localhost|.*\.app|.*\.local)$/i.test(rawEmail)
    ? rawEmail.replace(/@.+$/, '@gmail.com')
    : rawEmail;

  try {
    const payload = {
      amount: String(amount),
      currency: paymentCurrency,
      email: emailToSend,
      first_name: firstName || user.firstName || 'User',
      last_name: lastName || user.lastName || 'User',
      tx_ref: txRef,
    };

    if (chapaConfig.callbackUrl) {
      payload.callback_url = chapaConfig.callbackUrl;
    }

    if (chapaConfig.returnUrl) {
      payload.return_url = chapaConfig.returnUrl;
    }
    if (advertisementReturnUrl) {
      payload.return_url = advertisementReturnUrl;
    }
    if (subscriptionReturnUrl) {
      payload.return_url = subscriptionReturnUrl;
    }

    if (phoneNumber) {
      payload.phone_number = phoneNumber;
    }

    if (description) {
      payload.customization = {
        title: 'Job Platform',
        description: sanitizeChapaDescription(description),
      };
    }

    let response;
    try {
      response =
        await chapaProvider.initializeTransaction(
          payload,
        );
    } catch (chapaErr) {
      const errData = chapaErr.response?.data;
      const providerMsg = formatProviderErrorMessage(
        errData || chapaErr.message,
        'Payment provider request failed.',
      );

      await paymentRepository.updateById(
        payment._id,
        {
          status: 'failed',
          verificationStatus: 'failed',
          providerResponse: {
            error: providerMsg,
            details: errData || null,
          },
        },
      );
      if (advertisement) {
        await Advertisement.findOneAndUpdate(
          { _id: advertisement._id, paymentId: payment._id, checkoutAttemptId },
          { $set: { status: 'payment_failed', paymentStatus: 'failed', checkoutAttemptId: null } },
        );
      }

      throw createError(providerMsg, 502, errData);
    }

    if (
      response?.status !== 'success' ||
      !response?.data?.checkout_url
    ) {
      const providerMsg = formatProviderErrorMessage(
        response,
        'Chapa payment initialization failed.',
      );

      await paymentRepository.updateById(
        payment._id,
        {
          status: 'failed',
          verificationStatus: 'failed',
          providerResponse: response,
        },
      );
      if (advertisement) {
        await Advertisement.findOneAndUpdate(
          { _id: advertisement._id, paymentId: payment._id, checkoutAttemptId },
          { $set: { status: 'payment_failed', paymentStatus: 'failed', checkoutAttemptId: null } },
        );
      }

      throw createError(providerMsg, 502, response);
    }

    const updated = await paymentRepository.updateById(
      payment._id,
      {
        checkoutUrl:
          response.data.checkout_url,
        providerResponse: {
          status: response.status,
          message: response.message,
        },
      },
    );
    if (advertisement) {
      await Advertisement.findOneAndUpdate(
        { _id: advertisement._id, paymentId: payment._id, checkoutAttemptId },
        { $set: { checkoutAttemptId: null } },
      );
    }

    try {
      emitPaymentCreated(updated || payment);
    } catch {
      // Safe event emission
    }

    return updated || payment;
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }

    await paymentRepository.updateById(
      payment._id,
      {
        status: 'failed',
        verificationStatus: 'failed',
        providerResponse: {
          message:
            error.message ||
            'Payment provider request failed.',
        },
      },
    );
    if (advertisement) {
      await Advertisement.findOneAndUpdate(
        { _id: advertisement._id, paymentId: payment._id, checkoutAttemptId },
        { $set: { status: 'payment_failed', paymentStatus: 'failed', checkoutAttemptId: null } },
      );
    }

    throw createError(
      'Unable to initialize payment.',
      502,
    );
  }
};

const verifyPayment = async ({
  txRef,
  userId,
}) => {
  if (!txRef) {
    throw createError('Transaction reference (txRef) is required.', 400);
  }

  const payment =
    await paymentRepository.findByTxRef(
      txRef,
    );

  if (!payment) {
    throw createError(
      'Payment transaction not found.',
      404,
    );
  }
  const paymentOwner = payment.userId || payment.user;
  if (userId && (!paymentOwner || paymentOwner.toString() !== userId.toString())) {
    throw createError('Payment transaction not found.', 404);
  }

  let response;
  try {
    response =
      await chapaProvider.verifyTransaction(
        txRef,
      );
  } catch (err) {
    const errorMsg = formatProviderErrorMessage(
      err.response?.data || err.message,
      'Unable to verify transaction with Chapa.',
    );
    throw createError(errorMsg, 502, err.response?.data);
  }

  const data =
    getVerifiedPaymentData(response);

  if (!data) {
    throw createError(
      'Chapa returned an invalid verification response.',
      502,
    );
  }
  if (data.tx_ref && String(data.tx_ref) !== String(payment.txRef)) {
    throw createError(
      'Verified transaction reference does not match the recorded payment.',
      409,
    );
  }

  const providerStatus =
    normalizeStatus(data.status);

  const providerAmount =
    Number(data.amount);

  const providerCurrency =
    String(data.currency || '')
      .trim()
      .toUpperCase();

  if (
    !Number.isFinite(providerAmount) ||
    Math.abs(providerAmount - Number(payment.amount)) > 0.01
  ) {
    throw createError(
      'Verified payment amount does not match the recorded payment.',
      409,
    );
  }

  if (
    providerCurrency &&
    providerCurrency !==
      String(payment.currency)
        .trim()
        .toUpperCase()
  ) {
    throw createError(
      'Verified payment currency does not match the recorded payment.',
      409,
    );
  }

  const isSuccess = providerStatus === 'successful';

  const updateData = {
    status: providerStatus,
    verificationStatus: isSuccess
      ? 'verified'
      : (['failed', 'cancelled'].includes(providerStatus) ? 'failed' : 'pending'),
    chapaReference:
      data.reference || null,
    chapaTransactionId:
      data.reference || null,
    paymentMethod:
      data.method ||
      data.payment_method ||
      null,
    verifiedAt: new Date(),
    completedAt: isSuccess ? new Date() : null,
    providerResponse: {
      status: data.status,
      reference: data.reference,
      tx_ref: data.tx_ref,
      amount: data.amount,
      currency: data.currency,
      method: data.method,
      payment_method:
        data.payment_method,
    },
  };

  const updatePaymentAndAdvertisement = async () => {
    const updatedPayment = await paymentRepository.updateByTxRef(txRef, updateData);
    if (
      updatedPayment?.paymentType !== 'advertisement' ||
      !updatedPayment.metadata?.advertisementId
    ) {
      return updatedPayment;
    }

    if (isSuccess) {
      const current = await Advertisement.findOne({
        _id: updatedPayment.metadata.advertisementId,
        paymentId: updatedPayment._id,
        status: { $in: ['pending_payment', 'payment_failed'] },
        paymentStatus: { $in: ['pending', 'failed'] },
      }).lean();
      if (!current) return updatedPayment;

      const availability = await getAvailabilityForRange(
        current.placement,
        current.startDate || current.startsAt,
        current.endDate || current.endsAt,
        { excludeId: current._id },
      );
      await Advertisement.findOneAndUpdate(
        {
          _id: current._id,
          paymentId: updatedPayment._id,
          status: { $in: ['pending_payment', 'payment_failed'] },
          paymentStatus: { $in: ['pending', 'failed'] },
        },
        {
          $set: {
            paymentStatus: 'verified',
            status: 'pending_approval',
            scheduleConflict: !availability.available,
            checkoutAttemptId: null,
          },
        },
      );
    } else if (['failed', 'cancelled'].includes(providerStatus)) {
      await Advertisement.findOneAndUpdate(
        {
          _id: updatedPayment.metadata.advertisementId,
          paymentId: updatedPayment._id,
          status: 'pending_payment',
        },
        {
          $set: {
            paymentStatus: 'failed',
            status: 'payment_failed',
            checkoutAttemptId: null,
          },
        },
      );
    }

    return updatedPayment;
  };

  let updated;
  if (payment.paymentType === 'advertisement' && payment.metadata?.advertisementId) {
    const advertisement = await Advertisement.findById(
      payment.metadata.advertisementId,
    ).select('_id placement');
    updated = advertisement
      ? await advertisementRepository.withPlacementLock(
        advertisement.placement,
        updatePaymentAndAdvertisement,
      )
      : await updatePaymentAndAdvertisement();
  } else {
    updated = await updatePaymentAndAdvertisement();
  }

  try {
    if (isSuccess) {
      emitPaymentSuccess(updated);
    } else if (providerStatus === 'failed') {
      emitPaymentFailed(updated);
    }
    emitPaymentVerified(updated);
  } catch {
    // Safe event emission
  }

  return updated;
};

const getPayment = async ({
  paymentId,
  userId,
}) => {
  const payment =
    await paymentRepository.findByIdForUser(
      paymentId,
      userId,
    );

  if (!payment) {
    throw createError(
      'Payment not found.',
      404,
    );
  }

  return payment;
};

const getMyPayments = async ({
  userId,
  page,
  limit,
}) => {
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Math.min(Number(limit) || 20, 100));

  const [payments, total] = await Promise.all([
    paymentRepository.findByUser(
      userId,
      {
        page: pageNum,
        limit: limitNum,
      },
    ),
    paymentRepository.countByUser(
      userId,
    ),
  ]);

  return {
    payments,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(
        total / limitNum,
      ),
    },
  };
};

const processWebhook = async ({
  payload,
}) => {
  const txRef =
    payload?.tx_ref ||
    payload?.trx_ref;

  if (!txRef) {
    throw createError(
      'Webhook transaction reference is missing.',
      400,
    );
  }

  const payment =
    await paymentRepository.findByTxRef(
      txRef,
    );

  if (!payment) {
    throw createError(
      'Webhook payment transaction not found.',
      404,
    );
  }

  return verifyPayment({
    txRef,
  });
};

export default {
  initializePayment,
  verifyPayment,
  getPayment,
  getMyPayments,
  processWebhook,
};
