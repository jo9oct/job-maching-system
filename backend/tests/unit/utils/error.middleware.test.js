import { afterEach, describe, expect, jest, test } from '@jest/globals';

import errorMiddleware from '../../../src/middleware/error.middleware.js';

const originalNodeEnv = process.env.NODE_ENV;

describe('Error middleware', () => {
  afterEach(() => {
    jest.restoreAllMocks();

    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }
  });

  const invokeMiddleware = (error) => {
    const req = {
      requestId: 'request-123',
      method: 'GET',
      originalUrl: '/api/v1/test',
    };
    const res = {
      headersSent: false,
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    const next = jest.fn();

    jest.spyOn(console, 'error').mockImplementation(() => {});
    errorMiddleware(error, req, res, next);

    return { res, next };
  };

  test('returns the original message for client errors with an HTTP status', () => {
    const error = new Error('Job was not found.');
    error.statusCode = 404;

    const { res } = invokeMiddleware(error);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Job was not found.',
      requestId: 'request-123',
    });
  });

  test('does not expose unexpected server error messages', () => {
    process.env.NODE_ENV = 'production';
    const error = new Error('Database credentials are invalid.');
    error.statusCode = 500;

    const { res } = invokeMiddleware(error);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Request could not be completed.',
      requestId: 'request-123',
    });
  });

  test('returns unclassified server error messages outside production', () => {
    const error = new Error('Database connection failed.');

    const { res } = invokeMiddleware(error);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Database connection failed.',
      requestId: 'request-123',
    });
  });

  test('preserves messages from operational server errors', () => {
    const error = new Error('AI service is unavailable.');
    error.statusCode = 503;
    error.isOperational = true;

    const { res } = invokeMiddleware(error);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'AI service is unavailable.',
      requestId: 'request-123',
    });
  });
});
