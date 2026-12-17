import env from './env.js';

const chapaConfig = Object.freeze({
  baseUrl: env.chapa.baseUrl,
  secretKey: env.chapa.secretKey,
  publicKey: env.chapa.publicKey,
  webhookSecret: env.chapa.webhookSecret,
  callbackUrl: env.chapa.callbackUrl,
  returnUrl: env.chapa.returnUrl,
});

const isConfigured = () => Boolean(chapaConfig.secretKey);

export { isConfigured };

export default chapaConfig;
