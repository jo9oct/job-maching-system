import User from '../../models/User.js';
import hashPassword from '../../utils/hashPassword.js';
import { ROLES } from '../../constants/roles.js';
import { USER_STATUS } from '../../constants/userStatus.js';

const seedUsers = async () => {
  const existingUser = await User.findOne({
    email: 'admin@example.com',
  });

  if (existingUser) {
    return {
      created: false,
      message: 'Seed users already exist.',
    };
  }

  const passwordHash = await hashPassword('Admin@123456');

  const users = await User.insertMany([
    {
      firstName: 'System',
      lastName: 'Administrator',
      email: 'admin@example.com',
      passwordHash,
      role: ROLES.ADMIN,
      status: USER_STATUS.ACTIVE,
    },
    {
      firstName: 'Demo',
      lastName: 'Job Seeker',
      email: 'jobseeker@example.com',
      passwordHash,
      role: ROLES.JOB_SEEKER,
      status: USER_STATUS.ACTIVE,
    },
    {
      firstName: 'Demo',
      lastName: 'Employer',
      email: 'employer@example.com',
      passwordHash,
      role: ROLES.EMPLOYER,
      status: USER_STATUS.ACTIVE,
    },
  ]);

  return {
    created: true,
    count: users.length,
  };
};

export default seedUsers;