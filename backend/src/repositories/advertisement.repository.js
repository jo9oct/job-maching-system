import Advertisement from '../models/Advertisement.js';
import AdvertisementPlacementLock from '../models/AdvertisementPlacementLock.js';
import { randomUUID } from 'node:crypto';

const ADVERTISER_POPULATE_FIELDS = 'firstName lastName email profilePicture avatar role headline company';
const PENDING_BOOKING_TTL_MS = 15 * 60 * 1000;
const PENDING_CHECKOUT_TTL_MS = 30 * 60 * 1000;
const canonicalPlacement = (placement) => placement === 'search' ? 'sidebar' : placement;

const create = async (data) => {
  return Advertisement.create(data);
};

const findById = async (id) => {
  return Advertisement.findById(id)
    .populate('advertiser', ADVERTISER_POPULATE_FIELDS)
    .populate('advertiserId', ADVERTISER_POPULATE_FIELDS)
    .populate('paymentId', 'txRef amount currency status verificationStatus chapaReference')
    .lean();
};

const findByIdDocument = async (id) => {
  return Advertisement.findById(id);
};

const findByAdvertiser = async (
  advertiserId,
  {
    status,
    placement,
    page = 1,
    limit = 20,
    sortBy = 'createdAt',
    sortOrder = 'desc',
    skip: customSkip,
  } = {},
) => {
  const filter = {
    $or: [
      { advertiser: advertiserId },
      { advertiserId: advertiserId },
    ],
  };

  if (status) {
    filter.status = status;
  }

  if (placement) {
    filter.placement = placement;
  }

  const skip = customSkip !== undefined ? customSkip : (page - 1) * limit;
  const sort = {
    [sortBy]: sortOrder === 'asc' ? 1 : -1,
  };

  const [items, total] = await Promise.all([
    Advertisement.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('advertiser', ADVERTISER_POPULATE_FIELDS)
      .populate('paymentId', 'txRef amount currency status verificationStatus chapaReference')
      .lean(),
    Advertisement.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page,
    limit,
  };
};

const updateById = async (id, update) => {
  return Advertisement.findByIdAndUpdate(
    id,
    { $set: update },
    {
      new: true,
      runValidators: true,
    },
  )
    .populate('advertiser', ADVERTISER_POPULATE_FIELDS)
    .lean();
};

const deleteById = async (id) => {
  return Advertisement.findByIdAndDelete(id).lean();
};

const findScheduleOverlaps = async (placement, startDate, endDate, excludeId) => {
  const now = new Date();
  const filter = {
    $and: [
      {
        $or: [
          { startDate: { $lt: endDate } },
          { startDate: { $exists: false }, startsAt: { $lt: endDate } },
        ],
      },
      {
        $or: [
          { endDate: { $gt: startDate } },
          { endDate: { $exists: false }, endsAt: { $gt: startDate } },
        ],
      },
      {
        $or: [
          {
            status: { $in: ['pending_approval', 'scheduled', 'active', 'paused'] },
            paymentStatus: 'verified',
          },
          {
            status: 'pending_payment',
            paymentStatus: 'unpaid',
            createdAt: { $gt: new Date(now.getTime() - PENDING_BOOKING_TTL_MS) },
          },
          {
            status: 'pending_payment',
            paymentStatus: 'pending',
            $or: [
              { checkoutStartedAt: { $gt: new Date(now.getTime() - PENDING_CHECKOUT_TTL_MS) } },
              {
                checkoutStartedAt: null,
                createdAt: { $gt: new Date(now.getTime() - PENDING_CHECKOUT_TTL_MS) },
              },
            ],
          },
        ],
      },
    ],
  };
  if (placement) {
    filter.placement = placement === 'sidebar'
      ? { $in: ['sidebar', 'search'] }
      : placement;
  }
  if (excludeId) filter._id = { $ne: excludeId };

  return Advertisement.find(filter)
    .select('_id title placement status paymentStatus startDate startsAt endDate endsAt createdAt checkoutStartedAt')
    .lean();
};

const findSchedules = async (startDate, endDate) => (
  findScheduleOverlaps(null, startDate, endDate)
);

const findSchedulableAdvertisements = async (placement, startDate, endDate) => {
  return findScheduleOverlaps(placement, startDate, endDate);
};

const withPlacementLock = async (placement, operation, timeoutMs = 5000) => {
  const lockPlacement = canonicalPlacement(placement);
  await AdvertisementPlacementLock.init();
  const owner = randomUUID();
  const deadline = Date.now() + timeoutMs;

  try {
    await AdvertisementPlacementLock.updateOne(
      { placement: lockPlacement },
      { $setOnInsert: { placement: lockPlacement, owner: null, leaseUntil: new Date(0) } },
      { upsert: true },
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }

  let acquired = null;
  while (Date.now() <= deadline && !acquired) {
    acquired = await AdvertisementPlacementLock.findOneAndUpdate(
      { placement: lockPlacement, leaseUntil: { $lte: new Date() } },
      { $set: { owner, leaseUntil: new Date(Date.now() + 120000) } },
      { new: true },
    ).lean();

    if (!acquired) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }

  if (!acquired) {
    const error = new Error('Another booking is being processed for this placement. Please retry.');
    error.statusCode = 409;
    error.isOperational = true;
    throw error;
  }

  try {
    return await operation();
  } finally {
    await AdvertisementPlacementLock.updateOne(
      { placement: lockPlacement, owner },
      { $set: { owner: null, leaseUntil: new Date(0) } },
    );
  }
};

const withPlacementLocks = async (placements, operation) => {
  const orderedPlacements = [...new Set(placements.map(canonicalPlacement))].sort();
  const acquireNext = (index) => (
    index >= orderedPlacements.length
      ? operation()
      : withPlacementLock(orderedPlacements[index], () => acquireNext(index + 1))
  );
  return acquireNext(0);
};

const findActive = async ({
  placement,
  page = 1,
  limit = 20,
  skip: customSkip,
} = {}) => {
  const now = new Date();
  const skip = customSkip !== undefined ? customSkip : (page - 1) * limit;

  const filter = {
    status: 'active',
    paymentStatus: 'verified',
    $or: [
      { startDate: { $lte: now }, endDate: { $gt: now } },
      { startsAt: { $lte: now }, endsAt: { $gt: now } },
    ],
  };

  if (placement) {
    filter.placement = placement === 'sidebar'
      ? { $in: ['sidebar', 'search'] }
      : placement;
  }

  const [items, total] = await Promise.all([
    Advertisement.find(filter)
      .sort({ impressions: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('advertiser', 'firstName lastName profilePicture company')
      .populate('paymentId', 'txRef amount currency status verificationStatus chapaReference')
      .lean(),
    Advertisement.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page,
    limit,
  };
};

const incrementImpressions = async (id, count = 1) => {
  return Advertisement.findByIdAndUpdate(
    id,
    {
      $inc: {
        impressions: count,
      },
    },
    {
      new: true,
    },
  ).lean();
};

const incrementClicks = async (id, count = 1) => {
  return Advertisement.findByIdAndUpdate(
    id,
    {
      $inc: {
        clicks: count,
      },
    },
    {
      new: true,
    },
  ).lean();
};

const incrementTracking = async (id, type) => {
  const field = type === 'click' ? 'clicks' : 'impressions';
  return Advertisement.findOneAndUpdate(
    {
      _id: id,
      status: 'active',
      paymentStatus: 'verified',
      approvedAt: { $ne: null },
    },
    { $inc: { [field]: 1 } },
    { new: true },
  ).lean();
};

const findExpiredActive = async () => {
  const now = new Date();
  return Advertisement.find({
    status: { $in: ['pending_approval', 'active', 'paused', 'scheduled'] },
    $or: [
      { endDate: { $lte: now } },
      { endsAt: { $lte: now } },
    ],
  }).lean();
};

const findScheduledReadyToStart = async () => {
  const now = new Date();
  return Advertisement.find({
    status: 'scheduled',
    paymentStatus: 'verified',
    approvedAt: { $ne: null },
    $and: [
      { $or: [{ startDate: { $lte: now } }, { startsAt: { $lte: now } }] },
      { $or: [{ endDate: { $gt: now } }, { endsAt: { $gt: now } }] },
    ],
  }).select('_id');
};

const markScheduledActive = async (id, now = new Date()) => {
  return Advertisement.findOneAndUpdate(
    {
      _id: id,
      status: 'scheduled',
      paymentStatus: 'verified',
      approvedAt: { $ne: null },
      $and: [
        { $or: [{ startDate: { $lte: now } }, { startsAt: { $lte: now } }] },
        { $or: [{ endDate: { $gt: now } }, { endsAt: { $gt: now } }] },
      ],
    },
    { $set: { status: 'active' } },
    { new: true },
  ).lean();
};

const markExpired = async (id, now = new Date()) => {
  return Advertisement.findOneAndUpdate(
    {
      _id: id,
      status: { $in: ['pending_approval', 'active', 'paused', 'scheduled'] },
      $or: [
        { endDate: { $lte: now } },
        { endsAt: { $lte: now } },
      ],
    },
    {
      $set: {
        status: 'completed',
      },
    },
    {
      new: true,
    },
  ).lean();
};

const expirePendingBookings = async (now = new Date()) => {
  const unpaidBefore = new Date(now.getTime() - PENDING_BOOKING_TTL_MS);
  const checkoutBefore = new Date(now.getTime() - PENDING_CHECKOUT_TTL_MS);
  return Advertisement.find({
    status: 'pending_payment',
    $or: [
      { paymentStatus: 'unpaid', createdAt: { $lte: unpaidBefore } },
      {
        paymentStatus: 'pending',
        $or: [
          { checkoutStartedAt: { $lte: checkoutBefore } },
          { checkoutStartedAt: null, createdAt: { $lte: checkoutBefore } },
        ],
      },
    ],
  })
    .select('_id placement paymentId paymentStatus')
    .populate('paymentId', 'status');
};

const markPendingBookingExpired = async (id, paymentStatus, now = new Date()) => {
  const filter = {
    _id: id,
    status: 'pending_payment',
    paymentStatus,
  };
  if (paymentStatus === 'pending') {
    const checkoutBefore = new Date(now.getTime() - PENDING_CHECKOUT_TTL_MS);
    filter.$or = [
      { checkoutStartedAt: { $lte: checkoutBefore } },
      { checkoutStartedAt: null, createdAt: { $lte: checkoutBefore } },
    ];
  } else {
    filter.createdAt = { $lte: new Date(now.getTime() - PENDING_BOOKING_TTL_MS) };
  }

  return Advertisement.findOneAndUpdate(
    filter,
    {
      $set: paymentStatus === 'pending'
        ? { status: 'payment_failed', paymentStatus: 'failed' }
        : { status: 'cancelled' },
    },
    { new: true },
  ).lean();
};

export default {
  create,
  findById,
  findByIdDocument,
  findByAdvertiser,
  updateById,
  deleteById,
  findScheduleOverlaps,
  findSchedules,
  findSchedulableAdvertisements,
  withPlacementLock,
  withPlacementLocks,
  findActive,
  incrementImpressions,
  incrementClicks,
  incrementTracking,
  findExpiredActive,
  findScheduledReadyToStart,
  markScheduledActive,
  markExpired,
  expirePendingBookings,
  markPendingBookingExpired,
};
