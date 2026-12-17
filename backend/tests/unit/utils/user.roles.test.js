import { describe, expect, test } from '@jest/globals';
import User from '../../../src/models/User.js';

describe('User role defaults', () => {
  test('initializes selected workspaces and maps legacy user accounts to candidates', () => {
    const candidate = new User({ role: 'job_seeker' });
    const employer = new User({ role: 'employer' });
    const legacyCandidate = new User({ role: 'user' });

    expect(candidate.roles).toEqual(['job_seeker']);
    expect(employer.roles).toEqual(['employer']);
    expect(legacyCandidate.roles).toEqual(['job_seeker']);
  });
});
