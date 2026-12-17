import SystemSetting from '../../models/SystemSetting.js';

const seedAdminSettings = async () => {
  const settings = [
    {
      key: 'platform.name',
      value: 'Job and Professional Networking Platform',
      description: 'Platform display name.',
    },
    {
      key: 'platform.currency',
      value: 'ETB',
      description: 'Default platform currency.',
    },
    {
      key: 'platform.defaultSubscription',
      value: 'monthly',
      description: 'Default subscription plan.',
    },
  ];

  let created = 0;

  for (const setting of settings) {
    const existing = await SystemSetting.findOne({
      key: setting.key,
    });

    if (existing) {
      continue;
    }

    await SystemSetting.create(setting);
    created += 1;
  }

  return {
    created: created > 0,
    count: created,
  };
};

export default seedAdminSettings;