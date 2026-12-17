export const isValidObjectId = (value) => {
  if (typeof value !== 'string') {
    return false;
  }

  return /^[a-fA-F0-9]{24}$/.test(value);
};

export const normalizeObjectId = (value) => {
  if (typeof value !== 'string') {
    return value;
  }

  return value.trim();
};

export const normalizeString = (value) => {
  if (value === null || value === undefined) {
    return '';
  }

  if (typeof value !== 'string') {
    return value;
  }

  return value.trim();
};

export const normalizeStringArray = (values) => {
  if (!Array.isArray(values)) {
    return values;
  }

  return values
    .filter((value) => typeof value === 'string')
    .map((value) => value.trim())
    .filter(Boolean);
};

export const isNonEmptyString = (value) => {
  return typeof value === 'string' && value.trim().length > 0;
};

export default {
  isValidObjectId,
  normalizeObjectId,
  normalizeString,
  normalizeStringArray,
  isNonEmptyString,
};