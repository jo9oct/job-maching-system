import { describe, expect, test } from '@jest/globals';
import getClientIp from '../../../src/utils/clientIp.js';

describe('client IP resolution', () => {
  test('uses the Express-resolved client address and normalizes IPv4-mapped IPv6', () => {
    expect(getClientIp({
      ip: '::ffff:192.0.2.25',
      socket: { remoteAddress: '10.0.0.2' },
      headers: { 'x-forwarded-for': '198.51.100.40' },
    })).toBe('192.0.2.25');
  });

  test('does not trust an unprocessed forwarded header', () => {
    expect(getClientIp({
      socket: { remoteAddress: '::1' },
      headers: { 'x-forwarded-for': '198.51.100.40' },
    })).toBe('::1');
  });

  test('returns null when the request contains no valid network address', () => {
    expect(getClientIp({
      ip: 'not-an-ip',
      socket: { remoteAddress: 'also-not-an-ip' },
    })).toBeNull();
  });
});
