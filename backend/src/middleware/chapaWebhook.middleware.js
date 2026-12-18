import crypto from 'node:crypto';
import chapaConfig from '../config/chapa.js';
import env from '../config/env.js';

const getSignature = (req) =>
  req.headers['x-chapa-signature'] ||
  req.headers['chapa-signature'];

const chapaWebhookMiddleware = (
  req,
  res,
  next,
) => {
  const secret =
    chapaConfig.webhookSecret ||
    chapaConfig.secretKey ||
    (env.nodeEnv === 'test' ? 'testwebhooksecret' : undefined);

  const signature = getSignature(req);

  // In development or test mode, allow manual webhook testing if no signature header is sent
  if (!signature) {
    if (env.nodeEnv !== 'production') {
      return next();
    }

    const error = new Error(
      'Missing Chapa webhook signature.',
    );
    error.statusCode = 401;
    return next(error);
  }

  if (!secret) {
    const error = new Error(
      'Chapa webhook secret is not configured in .env (CHAPA_WEBHOOK_SECRET).',
    );
    error.statusCode = 500;
    return next(error);
  }

  const rawPayload =
    typeof req.body === 'string'
      ? req.body
      : JSON.stringify(req.body);

  const expectedSignature =
    crypto
      .createHmac('sha256', secret)
      .update(rawPayload)
      .digest('hex');

  const receivedBuffer =
    Buffer.from(
      String(signature),
      'utf8',
    );

  const expectedBuffer =
    Buffer.from(
      expectedSignature,
      'utf8',
    );

  if (
    receivedBuffer.length !==
    expectedBuffer.length
  ) {
    const error = new Error(
      'Invalid Chapa webhook signature.',
    );
    error.statusCode = 401;
    return next(error);
  }

  if (
    !crypto.timingSafeEqual(
      receivedBuffer,
      expectedBuffer,
    )
  ) {
    const error = new Error(
      'Invalid Chapa webhook signature.',
    );
    error.statusCode = 401;
    return next(error);
  }

  return next();
};

export default chapaWebhookMiddleware;
