import crypto from 'node:crypto';

import logger from '../utils/logger.js';

const requestLoggerMiddleware = (req, res, next) => {
  const incomingRequestId = req.get('X-Request-ID');

  req.requestId =
    incomingRequestId?.trim() ||
    crypto.randomUUID();

  res.setHeader('X-Request-ID', req.requestId);

  const startedAt = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs =
      Number(process.hrtime.bigint() - startedAt) / 1_000_000;

    logger.info('HTTP request completed', {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: Number(durationMs.toFixed(2)),
      ip: req.ip,
      userId: req.user?._id?.toString(),
    });
  });

  next();
};

export default requestLoggerMiddleware;