import PlatformAdvertisement from '../models/PlatformAdvertisement.js';

const create = (data) => PlatformAdvertisement.create(data);
const findById = (id) => PlatformAdvertisement.findById(id).lean();

const list = async ({ skip = 0, limit = 100 } = {}) => {
  const [items, total] = await Promise.all([
    PlatformAdvertisement.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    PlatformAdvertisement.countDocuments(),
  ]);
  return { items, total };
};

const updateById = (id, update) =>
  PlatformAdvertisement.findByIdAndUpdate(id, { $set: update }, {
    new: true,
    runValidators: true,
  }).lean();

const deleteById = (id) => PlatformAdvertisement.findByIdAndDelete(id).lean();

const findEligible = ({ placement, now = new Date() } = {}) => {
  const filter = {
    status: 'active',
    startsAt: { $lte: now },
    endsAt: { $gte: now },
  };
  if (placement) {
    filter.placement = placement === 'sidebar'
      ? { $in: ['sidebar', 'search'] }
      : placement;
  }
  return PlatformAdvertisement.find(filter).sort({ impressions: 1, createdAt: -1 }).limit(10).lean();
};

const increment = (id, field) =>
  PlatformAdvertisement.findOneAndUpdate(
    { _id: id, status: 'active', startsAt: { $lte: new Date() }, endsAt: { $gte: new Date() } },
    { $inc: { [field]: 1 } },
    { new: true },
  ).lean();

const expireActive = async () => {
  const result = await PlatformAdvertisement.updateMany(
    { status: 'active', endsAt: { $lt: new Date() } },
    { $set: { status: 'expired' } },
  );
  return result.modifiedCount || 0;
};

export default {
  create,
  findById,
  list,
  updateById,
  deleteById,
  findEligible,
  increment,
  expireActive,
};
