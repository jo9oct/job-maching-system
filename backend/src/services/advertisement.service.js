import advertisementRepository from '../repositories/advertisement.repository.js';
import platformAdvertisementRepository from '../repositories/platformAdvertisement.repository.js';
import AdvertisementTrackingEvent from '../models/AdvertisementTrackingEvent.js';
import advertisementPricingService from './advertisementPricing.service.js';
import {
  getAvailabilityForRange,
  getPeakOccupancy,
} from './advertisementAvailability.service.js';
import paymentService from './payment.service.js';
import paymentRepository from '../repositories/payment.repository.js';
import {
  getPagination,
  buildPaginationMeta,
} from '../utils/pagination.js';
import featureAccessService from './featureAccess.service.js';

const ADVERTISEMENT_STATUSES = Object.freeze([
  'draft',
  'pending_payment',
  'payment_failed',
  'pending_approval',
  'scheduled',
  'active',
  'paused',
  'completed',
  'expired',
  'rejected',
  'cancelled',
]);

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.isOperational = true;
  return error;
};

const getEntityId = (entity) => {
  if (!entity) return null;
  if (typeof entity === 'string') return entity;
  if (entity._id) return entity._id.toString();
  if (typeof entity.toString === 'function') return entity.toString();
  return null;
};

const normalizeDate = (value) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw createError('Invalid date.', 400);
  }

  return date;
};

const normalizeScheduleDate = (value) => {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return normalizeDate(`${value}T00:00:00.000Z`);
  }
  return normalizeDate(value);
};

const validateCampaignDates = (startDate, endDate) => {
  const start = normalizeDate(startDate);
  const end = normalizeDate(endDate);

  if (end <= start) {
    throw createError('Advertisement end date must be later than start date.', 400);
  }

  return {
    startDate: start,
    endDate: end,
  };
};

const getAdvertisementRange = (startDateValue, packageDays) => {
  const startDate = normalizeScheduleDate(startDateValue);
  const duration = Number(packageDays);
  if (!Number.isInteger(duration) || ![7, 15, 30].includes(duration)) {
    throw createError('Choose a supported advertisement package duration.', 400);
  }
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);
  if (startDate < startOfToday) {
    throw createError('Advertisement start date cannot be in the past.', 400);
  }
  const endDate = new Date(startDate.getTime() + duration * 86400000);
  return { startDate, endDate, packageDays: duration };
};

const suggestAvailableDates = async (placement, startDate, packageDays, capacity) => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const firstSearchDay = new Date(Math.max(
    today.getTime(),
    startDate.getTime() - 14 * 86400000,
  ));
  const lastSearchDay = new Date(startDate.getTime() + 30 * 86400000);
  const searchEnd = new Date(lastSearchDay.getTime() + packageDays * 86400000);
  const existing = await advertisementRepository.findScheduleOverlaps(
    placement,
    firstSearchDay,
    searchEnd,
  );
  const candidates = [];

  for (
    let candidate = new Date(firstSearchDay);
    candidate <= lastSearchDay;
    candidate = new Date(candidate.getTime() + 86400000)
  ) {
    if (candidate.getTime() === startDate.getTime()) continue;
    const end = new Date(candidate.getTime() + packageDays * 86400000);
    const peak = getPeakOccupancy(existing, candidate, end);
    if (peak < capacity.maxAds) {
      candidates.push({
        startDate: candidate.toISOString().slice(0, 10),
        endDate: end.toISOString().slice(0, 10),
        offsetDays: Math.round((candidate.getTime() - startDate.getTime()) / 86400000),
      });
    }
  }

  return candidates
    .sort((left, right) => Math.abs(left.offsetDays) - Math.abs(right.offsetDays) || left.offsetDays - right.offsetDays)
    .slice(0, 3)
    .map(({ startDate: suggestedStart, endDate: suggestedEnd }) => ({
      startDate: suggestedStart,
      endDate: suggestedEnd,
    }));
};

const checkAdvertisementAvailability = async ({
  placement,
  startDate: startDateValue,
  packageDays: packageDaysValue,
}) => {
  const { startDate, endDate, packageDays } = getAdvertisementRange(startDateValue, packageDaysValue);
  const capacity = await advertisementPricingService.getCapacity(placement);
  const availability = await getAvailabilityForRange(placement, startDate, endDate, { capacity });
  const alternatives = availability.available
    ? []
    : await suggestAvailableDates(placement, startDate, packageDays, capacity);

  return { ...availability, alternatives };
};

const createAdvertisement = async (advertiserId, payload) => {
  const access = await featureAccessService.requireProFeature(advertiserId, 'advertisingCampaigns');
  const placement = payload.placement || 'feed';
  return advertisementRepository.withPlacementLock(placement, async () => {
    const packageDays = Number(payload.packageDays);
    const {
      amount: baseAmount,
      currency,
      proDiscountPercent,
    } = await advertisementPricingService.getPrice(placement, packageDays);
    const discountPercent = access.plan === 'pro' ? proDiscountPercent : 0;
    const roundAmount = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
    const discountAmount = roundAmount(baseAmount * discountPercent / 100);
    const amount = roundAmount(baseAmount - discountAmount);
    if (amount <= 0) {
      throw createError(
        'The Pro discount must leave a positive campaign payment amount.',
        400,
        'INVALID_ADVERTISEMENT_DISCOUNT',
      );
    }
    const { startDate, endDate } = getAdvertisementRange(
      payload.startDate || payload.startsAt || new Date(),
      packageDays,
    );
    const availability = await getAvailabilityForRange(placement, startDate, endDate);
    if (!availability.available) {
      const error = createError(
        'The selected placement is not available for these dates. Choose one of the suggested dates.',
        409,
      );
      error.details = await suggestAvailableDates(
        placement,
        startDate,
        packageDays,
        availability.capacity,
      );
      throw error;
    }
    const mediaUrl = payload.mediaUrl || payload.image || payload.media || null;

    return advertisementRepository.create({
      ...payload,
      advertiser: advertiserId,
      advertiserId,
      startDate,
      startsAt: startDate,
      endDate,
      endsAt: endDate,
      packageDays,
      budget: amount,
      baseBudget: baseAmount,
      proDiscountPercent: discountPercent,
      discountAmount,
      currency,
      mediaUrl,
      image: mediaUrl,
      placement,
      status: 'pending_payment',
      paymentStatus: 'unpaid',
      amountSpent: 0,
      spentAmount: 0,
      impressions: 0,
      clicks: 0,
    });
  });
};

const getAdvertisement = async (advertisementId, userId) => {
  const advertisement = await advertisementRepository.findById(advertisementId);

  if (!advertisement) {
    throw createError('Advertisement not found.', 404);
  }

  const ownerId =
    getEntityId(advertisement.advertiser) ||
    getEntityId(advertisement.advertiserId);

  if (ownerId && ownerId !== userId.toString()) {
    throw createError('You do not have access to this advertisement.', 403);
  }

  return advertisement;
};

const listMyAdvertisements = async (
  advertiserId,
  {
    status,
    placement,
    page = 1,
    limit = 20,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = {},
) => {
  const pagination = getPagination(page, limit);

  const result = await advertisementRepository.findByAdvertiser(advertiserId, {
    status,
    placement,
    sortBy,
    sortOrder,
    skip: pagination.skip,
    limit: pagination.limit,
  });

  return {
    advertisements: result.items,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total: result.total,
    }),
  };
};

const updateAdvertisement = async (
  advertisementId,
  advertiserId,
  payload,
) => {
  const existing = await advertisementRepository.findById(advertisementId);

  if (!existing) {
    throw createError('Advertisement not found.', 404);
  }

  const ownerId =
    getEntityId(existing.advertiser) ||
    getEntityId(existing.advertiserId);

  if (ownerId && ownerId !== advertiserId.toString()) {
    throw createError('You do not have access to this advertisement.', 403);
  }

  if (!['draft', 'pending_payment', 'payment_failed'].includes(existing.status)) {
    throw createError('Only unpaid advertisements can be edited.', 409);
  }

  const requestedPlacement = payload.placement || existing.placement;
  const update = { ...payload };
  delete update.budget;
  delete update.currency;
  delete update.packageDays;

  if (payload.image || payload.mediaUrl || payload.media) {
    const url = payload.mediaUrl || payload.image || payload.media;
    update.mediaUrl = url;
    update.image = url;
  }

  if (payload.budget !== undefined && Number(payload.budget) <= 0) {
    throw createError('Advertisement budget must be greater than zero.', 400);
  }

  if (payload.placement === undefined) {
    return advertisementRepository.updateById(advertisementId, update);
  }

  return advertisementRepository.withPlacementLocks(
    advertisementPricingService.PLACEMENTS,
    async () => {
      const current = await advertisementRepository.findById(advertisementId);
      if (!current) throw createError('Advertisement not found.', 404);
      const currentOwnerId = getEntityId(current.advertiser) || getEntityId(current.advertiserId);
      if (currentOwnerId && currentOwnerId !== advertiserId.toString()) {
        throw createError('You do not have access to this advertisement.', 403);
      }
      if (!['draft', 'pending_payment', 'payment_failed'].includes(current.status)) {
        throw createError('Only unpaid advertisements can be edited.', 409);
      }
      if (current.placement !== requestedPlacement && current.paymentStatus === 'pending') {
        throw createError('Placement cannot be changed while checkout is in progress.', 409);
      }

      if (current.status !== 'draft' && current.placement !== requestedPlacement) {
        const startDate = normalizeDate(current.startDate || current.startsAt);
        const endDate = normalizeDate(current.endDate || current.endsAt);
        const availability = await getAvailabilityForRange(
          requestedPlacement,
          startDate,
          endDate,
          { excludeId: current._id },
        );
        if (!availability.available) {
          const error = createError(
            'The selected placement is not available for these dates. Choose a suggested date.',
            409,
          );
          error.details = await suggestAvailableDates(
            requestedPlacement,
            startDate,
            current.packageDays,
            availability.capacity,
          );
          throw error;
        }
      }

      return advertisementRepository.updateById(advertisementId, {
        ...update,
        placement: requestedPlacement,
      });
    },
  );
};

const deleteAdvertisement = async (advertisementId, advertiserId) => {
  const existing = await advertisementRepository.findById(advertisementId);

  if (!existing) {
    throw createError('Advertisement not found.', 404);
  }

  const ownerId =
    getEntityId(existing.advertiser) ||
    getEntityId(existing.advertiserId);

  if (ownerId && ownerId !== advertiserId.toString()) {
    throw createError('You do not have access to this advertisement.', 403);
  }

  const isProtectedStatus = [
    'active',
    'paused',
    'pending_approval',
  ].includes(existing.status);
  const isDeletableStatus = [
    'payment_failed',
    'completed',
    'expired',
  ].includes(existing.status);
  const isDeletablePaymentStatus =
    ['unpaid', 'pending', 'failed'].includes(existing.paymentStatus);

  if (isProtectedStatus || (!isDeletableStatus && !isDeletablePaymentStatus)) {
    throw createError(
      'Only unpaid, failed, or past advertisements can be deleted.',
      409,
    );
  }

  if (existing.paymentStatus === 'pending' && existing.paymentId?._id && existing.paymentId.status === 'pending') {
    await paymentRepository.updateById(existing.paymentId._id, {
      status: 'failed',
      verificationStatus: 'failed',
    });
  }

  await advertisementRepository.deleteById(advertisementId);

  return {
    deleted: true,
    advertisementId,
  };
};

const submitAdvertisement = async (advertisementId, advertiserId) => {
  const existing = await advertisementRepository.findById(advertisementId);

  if (!existing) {
    throw createError('Advertisement not found.', 404);
  }

  const ownerId =
    getEntityId(existing.advertiser) ||
    getEntityId(existing.advertiserId);

  if (ownerId && ownerId !== advertiserId.toString()) {
    throw createError('You do not have access to this advertisement.', 403);
  }

  if (existing.paymentStatus !== 'verified') {
    throw createError('Payment must be verified before an advertisement can be submitted for review.', 409);
  }

  return advertisementRepository.updateById(advertisementId, {
    status: 'pending_approval',
  });
};

const startAdvertisementCheckout = async (advertisementId, advertiserId, user, phoneNumber) => {
  const advertisement = await advertisementRepository.findById(advertisementId);
  if (!advertisement) throw createError('Advertisement not found.', 404);
  return advertisementRepository.withPlacementLock(advertisement.placement, async () => {
    const current = await advertisementRepository.findById(advertisementId);
    if (!current) throw createError('Advertisement not found.', 404);
    const ownerId = getEntityId(current.advertiserId) || getEntityId(current.advertiser);
    if (ownerId !== advertiserId.toString()) {
      throw createError('You do not have access to this advertisement.', 403);
    }
    if (!['pending_payment', 'payment_failed'].includes(current.status)) {
      throw createError('This advertisement is not awaiting payment.', 409);
    }

    const startDate = normalizeDate(current.startDate || current.startsAt);
    const endDate = normalizeDate(current.endDate || current.endsAt);
    const availability = await getAvailabilityForRange(
      current.placement,
      startDate,
      endDate,
      { excludeId: current._id },
    );
    if (!availability.available) {
      const error = createError(
        'The placement is no longer available for these dates. Choose an available date before paying.',
        409,
      );
      error.details = await suggestAvailableDates(
        current.placement,
        startDate,
        current.packageDays,
        availability.capacity,
      );
      throw error;
    }

    if (current.paymentStatus === 'pending' && current.paymentId?._id) {
      const existingPayment = await paymentRepository.findById(current.paymentId._id);
      if (existingPayment?.status === 'pending' && existingPayment.checkoutUrl) {
        await advertisementRepository.updateById(advertisementId, {
          checkoutStartedAt: new Date(),
        });
        return existingPayment;
      }
    }

    try {
      return await paymentService.initializePayment({
        user,
        amount: current.budget,
        currency: current.currency,
        phoneNumber,
        description: `Advertisement package ${current.packageDays} days`,
        paymentType: 'advertisement',
        metadata: {
          advertisementId: current._id.toString(),
          packageDays: current.packageDays,
        },
      });
    } catch (error) {
      await advertisementRepository.updateById(advertisementId, {
        paymentId: null,
        paymentStatus: 'failed',
        status: 'payment_failed',
      });
      throw error;
    }
  });
};

const pauseAdvertisement = async (advertisementId, advertiserId) => {
  const existing = await advertisementRepository.findById(advertisementId);

  if (!existing) {
    throw createError('Advertisement not found.', 404);
  }

  const ownerId =
    getEntityId(existing.advertiser) ||
    getEntityId(existing.advertiserId);

  if (ownerId && ownerId !== advertiserId.toString()) {
    throw createError('You do not have access to this advertisement.', 403);
  }

  if (existing.status !== 'active') {
    throw createError('Only active advertisements can be paused.', 409);
  }

  return advertisementRepository.updateById(advertisementId, {
    status: 'paused',
  });
};

const resumeAdvertisement = async (advertisementId, advertiserId) => {
  const existing = await advertisementRepository.findById(advertisementId);

  if (!existing) {
    throw createError('Advertisement not found.', 404);
  }

  const ownerId =
    getEntityId(existing.advertiser) ||
    getEntityId(existing.advertiserId);

  if (ownerId && ownerId !== advertiserId.toString()) {
    throw createError('You do not have access to this advertisement.', 403);
  }

  if (existing.status !== 'paused') {
    throw createError('Only paused advertisements can be resumed.', 409);
  }
  if (existing.paymentStatus !== 'verified' || !existing.approvedAt) {
    throw createError('Only paid and approved advertisements can be resumed.', 409);
  }

  const end = existing.endDate || existing.endsAt;
  if (end && new Date(end) <= new Date()) {
    return advertisementRepository.updateById(advertisementId, {
      status: 'completed',
    });
  }

  const start = existing.startDate || existing.startsAt;
  return advertisementRepository.updateById(advertisementId, {
    status: start && new Date(start) > new Date() ? 'scheduled' : 'active',
  });
};

const listActiveAdvertisements = async ({
  placement,
  page = 1,
  limit = 20,
} = {}) => {
  const pagination = getPagination(page, limit);

  const result = await advertisementRepository.findActive({
    placement,
    skip: pagination.skip,
    limit: pagination.limit,
  });
  let advertisements = result.items.map((item) => ({ ...item, source: 'advertiser' }));
  let total = result.total;
  if (total === 0) {
    const fallbackAds = await platformAdvertisementRepository.findEligible({ placement });
    advertisements = fallbackAds.map((item) => ({
      ...item,
      source: 'platform',
      mediaUrl: item.imageUrl,
      image: item.imageUrl,
      startDate: item.startsAt,
      endDate: item.endsAt,
    }));
    total = advertisements.length;
  }

  return {
    advertisements,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total,
    }),
  };
};

const recordTrackingEvent = async (advertisementId, type, visitorId) => {
  if (typeof visitorId !== 'string' || visitorId.length < 8 || visitorId.length > 128) {
    throw createError('A valid visitor ID is required for advertisement tracking.', 400);
  }
  const advertisement = await advertisementRepository.findById(advertisementId);
  const now = new Date();
  let source = 'advertiser';
  let start;
  let end;
  if (advertisement) {
    if (
      advertisement.status !== 'active' ||
      advertisement.paymentStatus !== 'verified'
    ) return null;
    start = advertisement.startDate || advertisement.startsAt;
    end = advertisement.endDate || advertisement.endsAt;
  } else {
    source = 'platform';
    const activeAd = await platformAdvertisementRepository.findById(advertisementId);
    if (!activeAd || activeAd.status !== 'active') return null;
    start = activeAd.startsAt;
    end = activeAd.endsAt;
  }

  if (start && new Date(start) > now) {
    return null;
  }
  if (end && new Date(end) <= now) {
    return null;
  }

  const day = now.toISOString().slice(0, 10);
  try {
    await AdvertisementTrackingEvent.create({
      advertisementId,
      source,
      type,
      visitorId,
      day,
      expiresAt: new Date(now.getTime() + 45 * 86400000),
    });
  } catch (error) {
    if (error.code === 11000) return null;
    throw error;
  }

  return source === 'advertiser'
    ? advertisementRepository.incrementTracking(advertisementId, type)
    : platformAdvertisementRepository.increment(
      advertisementId,
      type === 'impression' ? 'impressions' : 'clicks',
    );
};

const recordImpression = (advertisementId, visitorId) =>
  recordTrackingEvent(advertisementId, 'impression', visitorId);

const recordClick = (advertisementId, visitorId) =>
  recordTrackingEvent(advertisementId, 'click', visitorId);

const expireAdvertisements = async () => {
  const expired = await advertisementRepository.findExpiredActive();
  let completed = 0;

  for (const advertisement of expired) {
    const result = await advertisementRepository.markExpired(advertisement._id);

    if (result) {
      completed += 1;
    }
  }

  const readyToStart = await advertisementRepository.findScheduledReadyToStart();
  let activated = 0;
  for (const advertisement of readyToStart) {
    if (await advertisementRepository.markScheduledActive(advertisement._id)) {
      activated += 1;
    }
  }

  const staleBookings = await advertisementRepository.expirePendingBookings();
  let released = 0;
  for (const advertisement of staleBookings) {
    const expiredBooking = await advertisementRepository.withPlacementLock(
      advertisement.placement,
      async () => {
        const result = await advertisementRepository.markPendingBookingExpired(
          advertisement._id,
          advertisement.paymentStatus,
        );
        if (!result) return false;
        if (
          advertisement.paymentStatus === 'pending' &&
          advertisement.paymentId?.status === 'pending'
        ) {
          await paymentRepository.updateById(advertisement.paymentId._id, {
            status: 'failed',
            verificationStatus: 'failed',
          });
        }
        return true;
      },
    );
    if (expiredBooking) {
      released += 1;
    }
  }

  const expiredPlatformAds = await platformAdvertisementRepository.expireActive();

  return {
    found: expired.length,
    updated: completed + activated + released + expiredPlatformAds,
    completed,
    activated,
    releasedPending: released,
    platformUpdated: expiredPlatformAds,
  };
};

const activateAdvertisement = async (advertisementId, approvedBy) => {
  const existing = await advertisementRepository.findById(advertisementId);
  if (!existing) throw createError('Advertisement not found.', 404);

  return advertisementRepository.withPlacementLock(existing.placement, async () => {
    const current = await advertisementRepository.findById(advertisementId);
    if (!current) throw createError('Advertisement not found.', 404);
    if (current.status !== 'pending_approval' || current.paymentStatus !== 'verified') {
      throw createError('Only paid advertisements pending approval can be activated.', 409);
    }

    const startDate = normalizeDate(current.startDate || current.startsAt);
    const endDate = normalizeDate(current.endDate || current.endsAt);
    if (endDate <= new Date()) {
      return advertisementRepository.updateById(advertisementId, {
        status: 'completed',
      });
    }

    const availability = await getAvailabilityForRange(
      current.placement,
      startDate,
      endDate,
      { excludeId: current._id },
    );
    if (!availability.available) {
      await advertisementRepository.updateById(advertisementId, {
        scheduleConflict: true,
      });
      throw createError(
        'This advertisement conflicts with the configured placement capacity. Reschedule it before approval.',
        409,
      );
    }

    const approvedAt = new Date();
    return advertisementRepository.updateById(advertisementId, {
      status: startDate > approvedAt ? 'scheduled' : 'active',
      approvedAt,
      approvedBy,
      scheduleConflict: false,
    });
  });
};

const rejectAdvertisement = async (advertisementId) => {
  const existing = await advertisementRepository.findById(advertisementId);

  if (!existing) {
    throw createError('Advertisement not found.', 404);
  }

  if (!['pending_approval', 'pending_payment', 'payment_failed', 'draft'].includes(existing.status)) {
    throw createError('This advertisement cannot be rejected from its current status.', 409);
  }

  return advertisementRepository.updateById(advertisementId, {
    status: 'rejected',
  });
};

const rescheduleAdvertisement = async (advertisementId, startDateValue) => {
  const existing = await advertisementRepository.findById(advertisementId);
  if (!existing) throw createError('Advertisement not found.', 404);
  if (
    !['pending_approval', 'scheduled', 'active', 'paused'].includes(existing.status) ||
    existing.paymentStatus !== 'verified'
  ) {
    throw createError('Only paid, approved advertisements can be rescheduled.', 409);
  }

  return advertisementRepository.withPlacementLock(existing.placement, async () => {
    const { startDate, endDate, packageDays } = getAdvertisementRange(
      startDateValue,
      existing.packageDays,
    );
    const availability = await getAvailabilityForRange(
      existing.placement,
      startDate,
      endDate,
      { excludeId: existing._id },
    );
    if (!availability.available) {
      const error = createError(
        'The new dates conflict with another advertisement. Choose an available date.',
        409,
      );
      error.details = await suggestAvailableDates(
        existing.placement,
        startDate,
        packageDays,
        availability.capacity,
      );
      throw error;
    }

    const status = existing.status === 'pending_approval'
      ? 'pending_approval'
      : existing.status === 'paused'
        ? 'paused'
        : startDate > new Date()
          ? 'scheduled'
          : 'active';
    return advertisementRepository.updateById(advertisementId, {
      startDate,
      startsAt: startDate,
      endDate,
      endsAt: endDate,
      status,
      scheduleConflict: false,
    });
  });
};

const isValidStatus = (status) => {
  return ADVERTISEMENT_STATUSES.includes(status);
};

export default {
  createAdvertisement,
  checkAdvertisementAvailability,
  startAdvertisementCheckout,
  getAdvertisement,
  listMyAdvertisements,
  updateAdvertisement,
  deleteAdvertisement,
  submitAdvertisement,
  pauseAdvertisement,
  resumeAdvertisement,
  listActiveAdvertisements,
  recordImpression,
  recordClick,
  expireAdvertisements,
  rescheduleAdvertisement,
  activateAdvertisement,
  rejectAdvertisement,
  isValidStatus,
};
