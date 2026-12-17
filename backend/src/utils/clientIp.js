import { isIP } from 'node:net';

const normalizeIp = (value) => {
  if (typeof value !== 'string') return null;

  const trimmed = value.trim();
  const normalized = trimmed.toLowerCase().startsWith('::ffff:')
    ? trimmed.slice(7)
    : trimmed;

  return isIP(normalized) ? normalized : null;
};

const getClientIp = (req) =>
  normalizeIp(req.ip) || normalizeIp(req.socket?.remoteAddress) || null;

export default getClientIp;
