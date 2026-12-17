const normalizePositiveInteger = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isInteger(parsed) || parsed < 1) {
    return fallback;
  }

  return parsed;
};

export const getPagination = (
  pageOrOptions = 1,
  limitArg = 20,
  maxLimitArg = 100,
) => {
  let page = pageOrOptions;
  let limit = limitArg;
  let maxLimit = maxLimitArg;

  if (typeof pageOrOptions === 'object' && pageOrOptions !== null) {
    page = pageOrOptions.page;
    limit = pageOrOptions.limit ?? limitArg;
    maxLimit = pageOrOptions.maxLimit ?? maxLimitArg;
  }

  const normalizedPage = normalizePositiveInteger(page, 1);

  const normalizedLimit = Math.min(
    normalizePositiveInteger(limit, 20),
    maxLimit,
  );

  const skip = (normalizedPage - 1) * normalizedLimit;

  return {
    page: normalizedPage,
    limit: normalizedLimit,
    skip,
  };
};

export const buildPaginationMeta = ({
  page,
  limit,
  total,
}) => {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1 && totalPages > 0,
  };
};

export default {
  getPagination,
  buildPaginationMeta,
};
