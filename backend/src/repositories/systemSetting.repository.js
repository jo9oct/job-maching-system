import SystemSetting from '../models/SystemSetting.js';

const create = async (data) => {
  return SystemSetting.create(data);
};

const findById = async (id) => {
  return SystemSetting.findById(id).lean();
};

const findByKey = async (key) => {
  return SystemSetting.findOne({ key }).lean();
};

const findAll = async ({
  page = 1,
  limit = 50,
} = {}) => {
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    SystemSetting.find()
      .sort({ key: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    SystemSetting.countDocuments(),
  ]);

  return {
    items,
    total,
    page,
    limit,
  };
};

const updateByKey = async (key, update) => {
  return SystemSetting.findOneAndUpdate(
    { key },
    { $set: update },
    {
      new: true,
      runValidators: true,
    },
  ).lean();
};

const upsertByKey = async (key, update) => {
  return SystemSetting.findOneAndUpdate(
    { key },
    {
      $set: update,
      $setOnInsert: { key },
    },
    {
      upsert: true,
      new: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  ).lean();
};

const deleteByKey = async (key) => {
  return SystemSetting.findOneAndDelete({
    key,
  }).lean();
};

export default {
  create,
  findById,
  findByKey,
  findAll,
  updateByKey,
  upsertByKey,
  deleteByKey,
};