import ProfileView from '../models/ProfileView.js';

const recordUnique = async (profileId, viewerId) => {
  try {
    await ProfileView.create({ profileId, viewerId });
    return true;
  } catch (error) {
    if (error?.code === 11000) return false;
    throw error;
  }
};

const countByProfile = async (profileId) =>
  ProfileView.countDocuments({ profileId });

export default {
  recordUnique,
  countByProfile,
};
