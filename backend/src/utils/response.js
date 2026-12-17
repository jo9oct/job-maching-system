export const successResponse = (
  res,
  {
    statusCode = 200,
    message = 'Request completed successfully.',
    data = null,
    meta = undefined,
  } = {},
) => {
  const response = {
    success: true,
    message,
    data,
  };

  if (meta !== undefined) {
    response.meta = meta;
  }

  return res.status(statusCode).json(response);
};

export const errorResponse = (
  res,
  {
    statusCode = 500,
    message = 'An unexpected error occurred.',
    errors = undefined,
  } = {},
) => {
  const response = {
    success: false,
    message,
  };

  if (errors !== undefined) {
    response.errors = errors;
  }

  return res.status(statusCode).json(response);
};

export default {
  successResponse,
  errorResponse,
};