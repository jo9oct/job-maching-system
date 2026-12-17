import logger from '../utils/logger.js';

const normalizeError = (error) => {
  if (!error) {
    return {
      statusCode: 500,
      message: 'Internal server error.',
      details: undefined,
    };
  }

  if (error.name === 'ValidationError') {
    return {
      statusCode: 400,
      message: 'Validation failed.',
      details: Object.values(error.errors).map((item) => ({
        field: item.path,
        message: item.message,
      })),
    };
  }

  if (error.name === 'CastError') {
    return {
      statusCode: 400,
      message: 'Invalid resource identifier.',
    };
  }

  if (error.code === 11000) {
    return {
      statusCode: 409,
      message: 'A resource with the same unique value already exists.',
    };
  }

  if (error.name === 'JsonWebTokenError') {
    return {
      statusCode: 401,
      message: 'Invalid authentication token.',
    };
  }

  if (error.name === 'TokenExpiredError') {
    return {
      statusCode: 401,
      message: 'Authentication token has expired.',
    };
  }

  let errorMessage = error.message;
  if (typeof errorMessage === 'object') {
    errorMessage = JSON.stringify(errorMessage);
  } else if (!errorMessage || errorMessage === '[object Object]') {
    errorMessage = error.details
      ? (typeof error.details === 'string' ? error.details : JSON.stringify(error.details))
      : 'An error occurred while processing the request.';
  }

  if (error.statusCode || error.status) {
    const statusCode = error.statusCode || error.status;
    const hasClientErrorStatus =
      statusCode >= 400 && statusCode < 500;
    const isProduction =
      process.env.NODE_ENV === 'production';
    const shouldExposeMessage =
      error.isOperational ||
      hasClientErrorStatus ||
      !isProduction;

    return {
      statusCode,
      message: shouldExposeMessage
        ? errorMessage
        : 'Request could not be completed.',
      details: error.details,
    };
  }

  return {
    statusCode: 500,
    message:
      process.env.NODE_ENV === 'production'
        ? 'Internal server error.'
        : errorMessage || 'Internal server error.',
    details: error.details,
  };
};

const errorMiddleware = (error, req, res, next) => {
  const normalized = normalizeError(error);

  logger.error('Request failed', {
    requestId: req.requestId,
    method: req.method,
    path: req.originalUrl,
    statusCode: normalized.statusCode,
    errorName: error?.name,
    errorMessage: normalized.message,
    stack:
      process.env.NODE_ENV === 'production'
        ? undefined
        : error?.stack,
  });

  if (res.headersSent) {
    return next(error);
  }

  const response = {
    success: false,
    message: normalized.message,
  };

  if (
    normalized.details &&
    process.env.NODE_ENV !== 'production'
  ) {
    response.errors = normalized.details;
  }

  if (req.requestId) {
    response.requestId = req.requestId;
  }
  if (typeof error?.code === 'string') {
    response.code = error.code;
  }

  return res.status(normalized.statusCode).json(response);
};

export default errorMiddleware;
