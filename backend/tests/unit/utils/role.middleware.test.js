import { describe, expect, jest, test } from '@jest/globals';
import requireRole from '../../../src/middleware/role.middleware.js';

describe('Role middleware', () => {
  test('authorizes any role assigned to a dual-workspace account', () => {
    const next = jest.fn();
    const middleware = requireRole('employer');

    middleware(
      { user: { role: 'job_seeker', roles: ['job_seeker', 'employer'] } },
      {},
      next
    );

    expect(next).toHaveBeenCalledTimes(1);
  });

  test('rejects access when the requested role is not assigned', () => {
    const next = jest.fn();
    const status = jest.fn().mockReturnThis();
    const json = jest.fn();
    const middleware = requireRole('employer');

    middleware(
      { user: { role: 'job_seeker', roles: ['job_seeker'] } },
      { status, json },
      next
    );

    expect(status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
    expect(next).not.toHaveBeenCalled();
  });

  test('treats the legacy user role as a candidate role', () => {
    const next = jest.fn();
    const middleware = requireRole('job_seeker');

    middleware({ user: { role: 'user' } }, {}, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  test('treats superAdmin accounts as administrators', () => {
    const next = jest.fn();
    const middleware = requireRole('admin');

    middleware(
      { user: { role: 'superAdmin', roles: ['superAdmin'] } },
      {},
      next
    );

    expect(next).toHaveBeenCalledTimes(1);
  });
});
