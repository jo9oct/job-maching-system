import platformAdvertisementRepository from '../repositories/platformAdvertisement.repository.js';

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const validateDates = (startsAt, endsAt) => {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    throw createError('Advertisement end date must be later than a valid start date.');
  }
  return { startsAt: start, endsAt: end };
};

const list = ({ page = 1, limit = 100 } = {}) =>
  platformAdvertisementRepository.list({
    skip: (Math.max(1, Number(page)) - 1) * Math.max(1, Number(limit)),
    limit: Math.max(1, Number(limit)),
  });

const create = async (payload) => {
  const dates = validateDates(payload.startsAt, payload.endsAt);
  return platformAdvertisementRepository.create({
    ...payload,
    ...dates,
    status: payload.status || 'active',
    impressions: 0,
    clicks: 0,
  });
};

const update = async (id, payload) => {
  const existing = await platformAdvertisementRepository.findById(id);
  if (!existing) throw createError('Platform advertisement not found.', 404);
  const updateData = { ...payload };
  if (payload.startsAt || payload.endsAt) {
    Object.assign(
      updateData,
      validateDates(payload.startsAt || existing.startsAt, payload.endsAt || existing.endsAt),
    );
  }
  return platformAdvertisementRepository.updateById(id, updateData);
};

const remove = async (id) => {
  const existing = await platformAdvertisementRepository.findById(id);
  if (!existing) throw createError('Platform advertisement not found.', 404);
  await platformAdvertisementRepository.deleteById(id);
  return { deleted: true, id };
};

export default { list, create, update, remove };
