import subscriptionRepository from '../repositories/subscription.repository.js';
import paymentRepository from '../repositories/payment.repository.js';
import paymentService from './payment.service.js';
import featureAccessService from './featureAccess.service.js';

const createError = (
  message,
  statusCode = 400,
) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const getPlan = async (plan, billingCycle = 'monthly') => {
  const normalizedPlan = String(plan || '').toLowerCase().trim();
  const normalizedCycle = String(billingCycle || 'monthly').toLowerCase().trim();

  if (normalizedPlan !== 'pro') {
    throw createError(
      'Only the Pro plan can be purchased.',
      400,
    );
  }

  const plans = await featureAccessService.getPlanConfig();
  const amount = plans.pro.prices[normalizedCycle];
  const durationDays = plans.pro.durations[normalizedCycle];
  if (!plans.pro.enabled) {
    throw createError('Pro subscriptions are currently unavailable.', 409);
  }
  if (!Number.isFinite(Number(amount)) || !Number.isInteger(Number(durationDays))) {
    throw createError(
      'Invalid billing cycle. Available cycles: monthly, yearly.',
      400,
    );
  }

  return {
    amount: Number(amount),
    durationDays: Number(durationDays),
    billingCycle: normalizedCycle,
    currency: plans.pro.currency,
  };
};

const getAvailablePlans = async () => {
  return featureAccessService.getPlans();
};

const calculateEndDate = (
  startDate,
  durationDays,
) => {
  const endDate = new Date(startDate);
  endDate.setUTCDate(
    endDate.getUTCDate() + durationDays,
  );
  return endDate;
};

const expireIfNecessary = async (
  subscription,
) => {
  if (
    !subscription ||
    subscription.status !== 'active'
  ) {
    return subscription;
  }

  const checkDate = subscription.endDate || subscription.expiresAt;

  if (
    checkDate &&
    new Date(checkDate) > new Date()
  ) {
    return subscription;
  }

  return subscriptionRepository.updateById(
    subscription._id,
    {
      status: 'expired',
    },
  );
};

const createSubscription = async ({
  user,
  plan,
  billingCycle,
  phoneNumber,
  email,
}) => {
  const planConfig = await getPlan(plan, billingCycle);
  const normalizedPlan = 'pro';
  const currency = planConfig.currency;

  let activeSubscription =
    await subscriptionRepository.findActiveByUser(
      user._id,
    );

  activeSubscription =
    await expireIfNecessary(
      activeSubscription,
    );

  if (
    activeSubscription &&
    activeSubscription.status === 'active'
  ) {
    throw createError(
      'You already have an active subscription.',
      409,
    );
  }

  const subscription =
    await subscriptionRepository.create({
      user: user._id,
      userId: user._id,
      plan: normalizedPlan,
      billingCycle: planConfig.billingCycle,
      status: 'pending',
      amount: planConfig.amount,
      currency,
      durationDays: planConfig.durationDays,
    });

  try {
    const payment =
      await paymentService.initializePayment({
        user,
        amount: planConfig.amount,
        currency,
        phoneNumber,
        email,
        description: `${normalizedPlan} ${planConfig.billingCycle} subscription`.slice(0, 50),
        paymentType: 'subscription',
        subscriptionId: subscription._id,
      });

    const updated =
      await subscriptionRepository.updateById(
        subscription._id,
        {
          payment: payment._id,
          paymentId: payment._id,
          txRef: payment.txRef,
          checkoutUrl: payment.checkoutUrl,
        },
      );

    return updated || subscription;
  } catch (error) {
    await subscriptionRepository.updateById(
      subscription._id,
      {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancellationReason: error.message || 'Payment initialization failed',
      },
    );

    throw error;
  }
};

const activateFromPayment = async ({
  paymentId,
}) => {
  let subscription =
    await subscriptionRepository.findByPayment(
      paymentId,
    );

  const payment =
    await paymentRepository.findById(
      paymentId,
    );

  if (!payment) {
    throw createError(
      'Payment not found.',
      404,
    );
  }

  if (
    payment.paymentType !== 'subscription' ||
    payment.verificationStatus !== 'verified'
  ) {
    throw createError(
      'Only a verified subscription payment can activate a subscription.',
      409,
    );
  }

  if (!subscription && payment.subscriptionId) {
    subscription = await subscriptionRepository.findById(payment.subscriptionId);
  }
  if (!subscription && payment.txRef) {
    subscription = await subscriptionRepository.findByTxRef(payment.txRef);
  }

  if (!subscription) {
    return null;
  }

  const subscriptionOwner = subscription.userId || subscription.user;
  const paymentOwner = payment.userId || payment.user;
  if (
    !subscriptionOwner ||
    !paymentOwner ||
    subscriptionOwner.toString() !== paymentOwner.toString()
  ) {
    throw createError('Subscription payment does not belong to this subscription.', 409);
  }

  const isSuccess =
    payment.status === 'success' ||
    payment.status === 'successful' ||
    payment.status === 'completed';

  if (!isSuccess) {
    throw createError(
      'Payment has not been successfully verified.',
      409,
    );
  }

  if (
    Number(payment.amount) !==
    Number(subscription.amount)
  ) {
    throw createError(
      'Payment amount does not match the subscription amount.',
      409,
    );
  }
  if (
    String(payment.currency || '').toUpperCase() !==
    String(subscription.currency || '').toUpperCase()
  ) {
    throw createError(
      'Payment currency does not match the subscription currency.',
      409,
    );
  }

  if (
    subscription.status === 'active'
  ) {
    return subscription;
  }
  if (subscription.status !== 'pending') {
    throw createError('Only a pending subscription can be activated.', 409);
  }

  const startDate = new Date();
  const endDate = calculateEndDate(
    startDate,
    subscription.durationDays || 30,
  );

  return subscriptionRepository.updateById(
    subscription._id,
    {
      payment: payment._id,
      paymentId: payment._id,
      txRef: payment.txRef,
      status: 'active',
      startDate,
      startedAt: startDate,
      endDate,
      expiresAt: endDate,
      activatedAt: new Date(),
    },
  );
};

const verifyAndActivate = async ({
  txRef,
  userId,
}) => {
  if (!txRef) {
    throw createError(
      'Transaction reference (txRef) is required.',
      400,
    );
  }

  const payment =
    await paymentService.verifyPayment({
      txRef,
      userId,
    });

  if (!payment) {
    throw createError(
      'Payment verification failed.',
      502,
    );
  }

  const paymentOwner = payment.userId || payment.user;
  if (
    payment.paymentType !== 'subscription' ||
    !paymentOwner ||
    paymentOwner.toString() !== userId?.toString()
  ) {
    throw createError('Subscription payment not found.', 404);
  }

  const isSuccess =
    payment.status === 'success' ||
    payment.status === 'successful' ||
    payment.status === 'completed';

  if (!isSuccess) {
    return {
      payment,
      subscription: null,
    };
  }

  const subscription =
    await activateFromPayment({
      paymentId: payment._id,
    });

  return {
    payment,
    subscription,
  };
};

const getMySubscription = async ({
  userId,
}) => {
  let subscription =
    await subscriptionRepository.findActiveByUser(
      userId,
    );

  if (!subscription) {
    subscription = await subscriptionRepository.findLatestByUser(userId);
  }

  subscription =
    await expireIfNecessary(
      subscription,
    );

  if (
    subscription &&
    subscription.status === 'active'
  ) {
    return subscription;
  }

  return subscription;
};

const getSubscription = async ({
  subscriptionId,
  userId,
}) => {
  const subscription =
    await subscriptionRepository.findByIdForUser(
      subscriptionId,
      userId,
    );

  if (!subscription) {
    throw createError(
      'Subscription not found.',
      404,
    );
  }

  return expireIfNecessary(
    subscription,
  );
};

const getMySubscriptions = async ({
  userId,
  page,
  limit,
  status,
}) => {
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Math.min(Number(limit) || 20, 100));

  const [subscriptions, total] = await Promise.all([
    subscriptionRepository.findByUser(userId, {
      page: pageNum,
      limit: limitNum,
      status,
    }),
    subscriptionRepository.countByUser(userId, { status }),
  ]);

  return {
    subscriptions,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  };
};

const cancelSubscription = async ({
  subscriptionId,
  userId,
}) => {
  const subscription =
    await subscriptionRepository.findByIdForUser(
      subscriptionId,
      userId,
    );

  if (!subscription) {
    throw createError(
      'Subscription not found.',
      404,
    );
  }

  if (
    subscription.status !== 'active' &&
    subscription.status !== 'pending'
  ) {
    throw createError(
      `Only active or pending subscriptions can be cancelled. Current status is ${subscription.status}.`,
      400,
    );
  }

  const cancelled = await subscriptionRepository.cancelById(
    subscriptionId,
    userId,
  );

  return cancelled || subscription;
};

const processExpiredSubscriptions =
  async () => {
    const now = new Date();
    let expiredCount = 0;
    const activeCount = await subscriptionRepository.count({ status: 'active' });
    const pageCount = Math.ceil(activeCount / 100);
    let processed = 0;
    const activeSubscriptions = [];

    for (let page = 1; page <= pageCount; page += 1) {
      const subscriptions = await subscriptionRepository.findMany({
        page,
        limit: 100,
        status: 'active',
      });
      processed += subscriptions.length;
      activeSubscriptions.push(...subscriptions);
    }

    for (const subscription of activeSubscriptions) {
      const checkDate = subscription.endDate || subscription.expiresAt;
      if (checkDate && new Date(checkDate) <= now) {
        await subscriptionRepository.updateById(subscription._id, { status: 'expired' });
        expiredCount += 1;
      }
    }

    return {
      processed,
      expired: expiredCount,
    };
  };

export default {
  createSubscription,
  activateFromPayment,
  verifyAndActivate,
  getMySubscription,
  getSubscription,
  getMySubscriptions,
  cancelSubscription,
  processExpiredSubscriptions,
  expireSubscriptions: processExpiredSubscriptions,
  getAvailablePlans,
  getAccess: ({ userId }) => featureAccessService.getAccess(userId),
};
