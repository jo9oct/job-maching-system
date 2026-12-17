import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockSystemSettingRepository = {
  findByKey: jest.fn(),
};

jest.unstable_mockModule(
  '../../../src/repositories/systemSetting.repository.js',
  () => ({ default: mockSystemSettingRepository }),
);

const { default: platformSettingsService } = await import(
  '../../../src/services/platformSettings.service.js'
);

describe('platform settings', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSystemSettingRepository.findByKey.mockResolvedValue(null);
  });

  test('uses platform defaults when core settings are not stored', async () => {
    await expect(platformSettingsService.getPublicSettings()).resolves.toMatchObject({
      maintenanceMode: false,
      maintenanceMessage: platformSettingsService.DEFAULTS.maintenanceMessage,
      registrationOpen: true,
      emailVerificationRequired: true,
      platformFeePercent: 5,
      currency: 'ETB',
      maxMessageAttachmentSizeMb: platformSettingsService.DEFAULTS.maxUploadSizeMb,
    });
    await expect(platformSettingsService.getJobApprovalRequired()).resolves.toBe(false);
    await expect(platformSettingsService.getAutoCloseJobsAfterDays()).resolves.toBe(0);
  });

  test('applies saved registration and upload values', async () => {
    mockSystemSettingRepository.findByKey.mockImplementation(async (key) => {
      if (key === 'registration_open') return { value: 'false' };
      if (key === 'max_upload_size_mb') return { value: 25 };
      return null;
    });

    await expect(platformSettingsService.getRegistrationOpen()).resolves.toBe(false);
    await expect(platformSettingsService.getMaxUploadSizeBytes()).resolves.toBe(
      25 * 1024 * 1024,
    );
  });

  test('rejects invalid saved upload limits instead of ignoring them', async () => {
    mockSystemSettingRepository.findByKey.mockResolvedValue({ value: 0 });

    await expect(
      platformSettingsService.getMaxUploadSizeBytes(),
    ).rejects.toMatchObject({
      statusCode: 400,
      code: 'INVALID_SYSTEM_SETTING_VALUE',
    });
  });

  test('normalizes and validates the new admin-controlled settings', () => {
    expect(platformSettingsService.normalizeSettingValue('email_verification_required', 'false')).toBe(false);
    expect(platformSettingsService.normalizeSettingValue('job_approval_required', true)).toBe(true);
    expect(platformSettingsService.normalizeSettingValue('maintenance_message', '  Planned update  ')).toBe('Planned update');
    expect(platformSettingsService.normalizeSettingValue('auto_close_jobs_after_days', 30)).toBe(30);
    expect(() => platformSettingsService.normalizeSettingValue('auto_close_jobs_after_days', 1.5)).toThrow();
    expect(() => platformSettingsService.normalizeSettingValue('maintenance_message', '')).toThrow();
  });
});
