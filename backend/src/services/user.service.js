import userRepository from '../repositories/user.repository.js';
import profileViewRepository from '../repositories/profileView.repository.js';
import jobSeekerProfileRepository from '../repositories/jobSeekerProfile.repository.js';
import employerProfileRepository from '../repositories/employerProfile.repository.js';
import { isValidObjectId } from '../utils/validation.js';
import featureAccessService from './featureAccess.service.js';

const sanitizeUser = (user) => {
  if (!user) {
    return null;
  }

  const result = user.toObject
    ? user.toObject()
    : { ...user };

  delete result.passwordHash;

  return result;
};

const hasRole = (user, role) => {
  const roles = Array.isArray(user.roles) && user.roles.length > 0
    ? user.roles
    : [user.role];
  return roles.some((assignedRole) =>
    (assignedRole === 'user' ? 'job_seeker' : assignedRole) === role
  );
};

const getUserById = async (userId) => {
  const user = await userRepository.findById(userId);

  if (!user) {
    const error = new Error('User not found.');
    error.statusCode = 404;
    error.code = 'USER_NOT_FOUND';
    throw error;
  }

  return sanitizeUser(user);
};

const updateUser = async (userId, updateData) => {
  const safeData = { ...updateData };

  if (safeData.advertisementPreferences?.showAds !== undefined) {
    const access = await featureAccessService.getAccess(userId);
    if (access.plan !== 'pro') {
      const error = new Error('Only Pro subscribers can change ad visibility.');
      error.statusCode = 403;
      error.code = 'PRO_FEATURE_REQUIRED';
      throw error;
    }
  }

  if (typeof safeData.location === 'string') {
    safeData.location = {
      address: safeData.location.trim(),
    };
  }

  delete safeData.password;
  delete safeData.passwordHash;
  delete safeData.role;
  delete safeData.status;
  delete safeData.emailVerified;
  delete safeData.tokenVersion;

  const user = await userRepository.updateById(
    userId,
    safeData,
  );

  if (!user) {
    const error = new Error('User not found.');
    error.statusCode = 404;
    error.code = 'USER_NOT_FOUND';
    throw error;
  }

  return sanitizeUser(user);
};

const getMyProfile = async (userId) => {
  const user = await userRepository.findById(userId);

  if (!user) {
    const error = new Error('User not found.');
    error.statusCode = 404;
    error.code = 'USER_NOT_FOUND';
    throw error;
  }

  const result = {
    user: {
      ...sanitizeUser(user),
      profileViews: await profileViewRepository.countByProfile(userId),
    },
    profile: null,
  };

  if (user.role === 'job_seeker') {
    result.profile =
      await jobSeekerProfileRepository.findByUserId(userId);
  }

  if (user.role === 'employer') {
    result.profile =
      await employerProfileRepository.findByUserId(userId);
  }

  return result;
};

const getPublicProfile = async (userId, viewerId) => {
  if (!isValidObjectId(userId)) {
    const error = new Error('Invalid user identifier.');
    error.statusCode = 400;
    error.code = 'INVALID_USER_ID';
    throw error;
  }

  const user = await userRepository.findById(userId);

  if (!user || user.status !== 'active') {
    const error = new Error('User not found.');
    error.statusCode = 404;
    error.code = 'USER_NOT_FOUND';
    throw error;
  }

  if (viewerId && userId.toString() !== viewerId.toString()) {
    await profileViewRepository.recordUnique(userId, viewerId);
  }

  const roles = [
    ...new Set(
      [...(Array.isArray(user.roles) ? user.roles : []), user.role]
        .map((role) => (role === 'user' ? 'job_seeker' : role))
        .filter((role) => ['job_seeker', 'employer'].includes(role)),
    ),
  ];
  const [jobSeekerProfile, employerProfile] = await Promise.all([
    roles.includes('job_seeker')
      ? jobSeekerProfileRepository.findByUserId(userId)
      : null,
    roles.includes('employer')
      ? employerProfileRepository.findByUserId(userId)
      : null,
  ]);

  const publicUser = {
    id: user._id,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    roles,
    bio: user.bio || '',
    profileImage: user.profileImage || null,
    avatarUrl: user.profileImage || null,
    location: user.location || null,
    headline: user.headline || '',
    profileViews: await profileViewRepository.countByProfile(userId),
    createdAt: user.createdAt,
    profile: user.role === 'employer'
      ? employerProfile
      : jobSeekerProfile,
    jobSeekerProfile,
    employerProfile,
  };

  return publicUser;
};

const getMyProfileViews = async (userId) => ({
  profileViews: await profileViewRepository.countByProfile(userId),
});

const updateJobSeekerProfile = async (
  userId,
  profileData,
) => {
  const user = await userRepository.findById(userId);

  if (!user) {
    const error = new Error('User not found.');
    error.statusCode = 404;
    error.code = 'USER_NOT_FOUND';
    throw error;
  }

  if (!hasRole(user, 'job_seeker')) {
    const error = new Error(
      'Only job seekers can manage a job-seeker profile.',
    );

    error.statusCode = 403;
    error.code = 'INVALID_PROFILE_ROLE';

    throw error;
  }

  return jobSeekerProfileRepository.createOrUpdate(
    userId,
    profileData,
  );
};

const updateEmployerProfile = async (
  userId,
  profileData,
) => {
  const user = await userRepository.findById(userId);

  if (!user) {
    const error = new Error('User not found.');
    error.statusCode = 404;
    error.code = 'USER_NOT_FOUND';
    throw error;
  }

  if (!hasRole(user, 'employer')) {
    const error = new Error(
      'Only employers can manage an employer profile.',
    );

    error.statusCode = 403;
    error.code = 'INVALID_PROFILE_ROLE';

    throw error;
  }

  const data = { ...profileData };
  if (data.companyDescription && !data.description) {
    data.description = data.companyDescription;
  }

  return employerProfileRepository.createOrUpdate(
    userId,
    data,
  );
};

const deleteMyProfile = async (userId) => {
  const user = await userRepository.findById(userId);

  if (!user) {
    const error = new Error('User not found.');
    error.statusCode = 404;
    error.code = 'USER_NOT_FOUND';
    throw error;
  }

  if (user.role === 'job_seeker') {
    await jobSeekerProfileRepository.deleteByUserId(userId);
  }

  if (user.role === 'employer') {
    await employerProfileRepository.deleteByUserId(userId);
  }

  await userRepository.updateById(userId, {
    deletedAt: new Date(),
    status: 'inactive',
    $inc: { tokenVersion: 1 },
  });

  return {
    message: 'Profile deleted successfully.',
  };
};

export default {
  getUserById,
  updateUser,
  getMyProfile,
  getMyProfileViews,
  getPublicProfile,
  updateJobSeekerProfile,
  updateEmployerProfile,
  deleteMyProfile,
};