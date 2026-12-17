import Feedback from '../models/Feedback.js';

const USER_FIELDS = 'firstName lastName email role';

const create = async (data) => {
  const feedback = await Feedback.create(data);
  return Feedback.findById(feedback._id)
    .populate('submitterId', USER_FIELDS)
    .populate('respondedBy', USER_FIELDS)
    .populate('statusUpdatedBy', USER_FIELDS)
    .lean();
};

const findById = async (id) =>
  Feedback.findById(id)
    .populate('submitterId', USER_FIELDS)
    .populate('respondedBy', USER_FIELDS)
    .populate('statusUpdatedBy', USER_FIELDS)
    .lean();

const findBySubmitter = async (submitterId, { skip = 0, limit = 20 } = {}) => {
  const filter = { submitterId };
  const [items, total] = await Promise.all([
    Feedback.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('respondedBy', USER_FIELDS)
      .populate('statusUpdatedBy', USER_FIELDS)
      .lean(),
    Feedback.countDocuments(filter),
  ]);
  return { items, total };
};

const findAll = async ({
  category,
  status,
  skip = 0,
  limit = 20,
} = {}) => {
  const filter = {};
  if (category) filter.category = category;
  if (status) filter.status = status;

  const [items, total] = await Promise.all([
    Feedback.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('submitterId', USER_FIELDS)
      .populate('respondedBy', USER_FIELDS)
      .populate('statusUpdatedBy', USER_FIELDS)
      .lean(),
    Feedback.countDocuments(filter),
  ]);
  return { items, total };
};

const updateById = async (id, update) =>
  Feedback.findByIdAndUpdate(
    id,
    { $set: update },
    { new: true, runValidators: true },
  )
    .populate('submitterId', USER_FIELDS)
    .populate('respondedBy', USER_FIELDS)
    .populate('statusUpdatedBy', USER_FIELDS)
    .lean();

export default {
  create,
  findById,
  findBySubmitter,
  findAll,
  updateById,
};
