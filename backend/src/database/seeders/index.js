import seedUsers from './user.seeder.js';
import seedJobs from './job.seeder.js';
import seedAdminSettings from './admin.seeder.js';

const runSeeders = async () => {
  const userResult = await seedUsers();
  const jobResult = await seedJobs();
  const adminResult = await seedAdminSettings();

  return {
    users: userResult,
    jobs: jobResult,
    adminSettings: adminResult,
  };
};

export default runSeeders;