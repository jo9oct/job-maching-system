import JobSeekerProfile from '../models/JobSeekerProfile.js';

const create = async (data) => {
  return JobSeekerProfile.create(data);
};

const findById = async (id) => {
  return JobSeekerProfile.findById(id);
};

const findByUserId = async (userId, { populateUser = false } = {}) => {
  if (!userId) return null;
  let query = JobSeekerProfile.findOne({
    userId,
  });
  if (populateUser) {
    query = query.populate(
      'userId',
      'firstName lastName email location status notificationPreferences role',
    );
  }
  return query;
};

const findByUser = findByUserId;

const createOrUpdate = async (userId, profileData) => {
  return JobSeekerProfile.findOneAndUpdate(
    { userId },
    {
      $set: {
        ...profileData,
        userId,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  );
};

const updateByUserId = async (userId, data) => {
  return JobSeekerProfile.findOneAndUpdate(
    { userId },
    { $set: data },
    {
      new: true,
      runValidators: true,
    },
  );
};

const updateByUser = updateByUserId;

const deleteByUserId = async (userId) => {
  return JobSeekerProfile.findOneAndDelete({
    userId,
  });
};

const deleteByUser = deleteByUserId;

const findMany = async (filter = {}, { limit = 50, skip = 0 } = {}) => {
  return JobSeekerProfile.find(filter)
    .populate(
      'userId',
      'firstName lastName email avatarUrl profileImage location status notificationPreferences role',
    )
    .limit(limit)
    .skip(skip)
    .lean();
};

const findByUserIds = async (userIds) => {
  if (!Array.isArray(userIds) || userIds.length === 0) return [];

  return JobSeekerProfile.find({ userId: { $in: userIds } })
    .select('userId headline skills extractedSkills interests education experience professionalInfo openToWork')
    .lean();
};

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const findCandidatesForJob = async (job, { limit = 500 } = {}) => {
  const skills = (Array.isArray(job.skills) ? job.skills : [])
    .filter((skill) => typeof skill === 'string' && skill.trim())
    .slice(0, 30)
    .map((skill) => new RegExp(escapeRegex(skill.trim()), 'i'));
  const industry = job.industry || job.category || job.employerProfile?.industry;
  const titleTerms = String(job.title || '')
    .split(/[^a-zA-Z0-9+#]+/)
    .filter((term) => term.length >= 4 && !['senior', 'junior', 'lead', 'staff'].includes(term.toLowerCase()))
    .slice(0, 8)
    .map((term) => new RegExp(escapeRegex(term), 'i'));
  const jobLocation = typeof job.location === 'string'
    ? job.location
    : [job.location?.city, job.location?.country].filter(Boolean).join(' ');
  const locationTerms = jobLocation
    .split(/[^a-zA-Z0-9]+/)
    .filter((term) => term.length >= 3)
    .slice(0, 4)
    .map((term) => new RegExp(escapeRegex(term), 'i'));
  const interestTerms = [
    ...(industry ? [new RegExp(escapeRegex(industry), 'i')] : []),
    ...titleTerms,
  ];
  const signals = [];

  if (skills.length > 0) {
    signals.push({ skills: { $in: skills } }, { extractedSkills: { $in: skills } });
  }
  if (interestTerms.length > 0) {
    signals.push(
      { interests: { $in: interestTerms } },
      { headline: { $in: interestTerms } },
      { professionalSummary: { $in: interestTerms } },
      { 'professionalInfo.department': { $in: interestTerms } },
      { 'professionalInfo.careerSummary': { $in: interestTerms } },
    );
    if (titleTerms.length > 0) {
      signals.push({ 'experience.position': { $in: titleTerms } });
    }
    if (interestTerms.length > 0) {
      signals.push({ 'education.fieldOfStudy': { $in: interestTerms } });
    }
  }
  if (locationTerms.length > 0) {
    signals.push({ preferredLocations: { $in: locationTerms } });
  }
  if (job.employmentType) {
    signals.push({ preferredJobTypes: job.employmentType });
  }
  if (job.workMode) {
    signals.push({ preferredWorkModes: job.workMode });
  }

  if (signals.length === 0) return [];

  return JobSeekerProfile.find({
    openToWork: { $ne: false },
    $or: signals,
  })
    .populate(
      'userId',
      'firstName lastName email avatarUrl profileImage location status notificationPreferences role',
    )
    .sort({ updatedAt: -1 })
    .limit(Math.max(1, Math.min(Number(limit) || 500, 1000)))
    .lean();
};

export default {
  create,
  findById,
  findByUserId,
  findByUser,
  createOrUpdate,
  updateByUserId,
  updateByUser,
  deleteByUserId,
  deleteByUser,
  findMany,
  findByUserIds,
  findCandidatesForJob,
};
