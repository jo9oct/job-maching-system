import { describe, expect, jest, test } from '@jest/globals';

const mockAuthService = {
  changePassword: jest.fn(),
  updateProfile: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/services/auth.service.js',
  () => ({
    default: mockAuthService,
  })
);

const { changePassword, updateProfile } = await import(
  '../../../src/controllers/auth.controller.js'
);

const createResponse = () => {
  const res = {
    status: jest.fn(),
    json: jest.fn(),
  };
  res.status.mockReturnValue(res);
  return res;
};

describe('Authenticated account mutations', () => {
  test('updates only the authenticated user profile, ignoring a URL user ID', async () => {
    mockAuthService.updateProfile.mockResolvedValue({ success: true });
    const res = createResponse();

    await updateProfile(
      {
        params: { _id: 'another-account-id' },
        user: { _id: 'authenticated-account-id' },
        body: { profileImage: 'https://example.com/photo.jpg' },
      },
      res,
      jest.fn()
    );

    expect(mockAuthService.updateProfile).toHaveBeenCalledWith(
      'authenticated-account-id',
      { profileImage: 'https://example.com/photo.jpg' }
    );
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('changes only the authenticated user password, ignoring a URL user ID', async () => {
    mockAuthService.changePassword.mockResolvedValue({ success: true });
    const res = createResponse();

    await changePassword(
      {
        params: { _id: 'another-account-id' },
        auth: { userId: 'authenticated-account-id' },
        body: { currentPassword: 'current', newPassword: 'new-password' },
      },
      res,
      jest.fn()
    );

    expect(mockAuthService.changePassword).toHaveBeenCalledWith(
      'authenticated-account-id',
      'current',
      'new-password'
    );
    expect(res.status).toHaveBeenCalledWith(200);
  });
});
