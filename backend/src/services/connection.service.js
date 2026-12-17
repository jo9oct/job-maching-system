import connectionRepository from '../repositories/connection.repository.js';
import userRepository from '../repositories/user.repository.js';
import jobSeekerProfileRepository from '../repositories/jobSeekerProfile.repository.js';
import employerProfileRepository from '../repositories/employerProfile.repository.js';

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const getEntityId = (entity) => {
  if (!entity) return null;
  if (typeof entity === 'string') return entity;
  if (entity._id) return entity._id.toString();
  return entity.toString();
};

const normalizeRoles = (user) => [
  ...new Set(
    [...(Array.isArray(user.roles) ? user.roles : []), user.role]
      .map((role) => (role === 'user' ? 'job_seeker' : role))
      .filter((role) => ['job_seeker', 'employer'].includes(role)),
  ),
];

const normalizeText = (value) => String(value || '').trim().toLowerCase();

const stringSet = (values) => new Set(
  values
    .flatMap((value) => Array.isArray(value) ? value : [value])
    .filter((value) => typeof value === 'string' && value.trim())
    .map(normalizeText),
);

const tokensFrom = (values) => {
  const ignored = new Set(['and', 'the', 'for', 'with', 'from', 'into', 'at', 'of']);
  return new Set(
    (Array.isArray(values) ? values : [values])
      .flatMap((value) => Array.isArray(value) ? value : [value])
      .filter((value) => typeof value === 'string')
      .flatMap((value) => normalizeText(value).split(/[^a-z0-9+#]+/))
      .filter((token) => token.length > 2 && !ignored.has(token)),
  );
};

const sharedCount = (left, right) => {
  let count = 0;
  for (const value of left) {
    if (right.has(value)) count += 1;
  }
  return count;
};

const profileLocation = (user, employerProfile) => {
  const location = employerProfile?.location || user.location;
  if (typeof location === 'string') {
    const [city = '', country = ''] = location.split(',').map((part) => part.trim());
    return { city: normalizeText(city), country: normalizeText(country) };
  }
  return {
    city: normalizeText(location?.city),
    country: normalizeText(location?.country),
  };
};

const professionalTerms = (user, seekerProfile, employerProfile) => [
  user.headline,
  seekerProfile?.headline,
  seekerProfile?.professionalInfo?.department,
  seekerProfile?.professionalInfo?.careerSummary,
  ...(seekerProfile?.experience || []).map((item) => item.position),
  employerProfile?.industry,
];

const educationInstitutions = (profile) =>
  stringSet((profile?.education || []).map((item) => item.institution));

const roleFitScore = (viewerRoles, targetRoles) => {
  let score = 0;
  if (viewerRoles.includes('employer') && targetRoles.includes('job_seeker')) score += 10;
  if (viewerRoles.includes('job_seeker') && targetRoles.includes('employer')) score += 10;
  if (score === 0 && viewerRoles.some((role) => targetRoles.includes(role))) score = 4;
  return Math.min(12, score);
};

const activityScore = (user) => {
  const lastActive = new Date(user.lastLogin || user.updatedAt || user.createdAt);
  if (Number.isNaN(lastActive.getTime())) return 0;
  const daysSinceActive = (Date.now() - lastActive.getTime()) / (24 * 60 * 60 * 1000);
  if (daysSinceActive <= 7) return 4;
  if (daysSinceActive <= 30) return 2;
  return 0;
};

const diversityOrder = (ranked) => {
  const remaining = [...ranked];
  const ordered = [];
  while (remaining.length) {
    let selectedIndex = 0;
    const recent = ordered.slice(-2);
    if (
      recent.length === 2 &&
      recent[0].group === recent[1].group
    ) {
      const alternativeIndex = remaining.findIndex((candidate) =>
        candidate.group !== recent[1].group &&
        candidate.score >= remaining[0].score * 0.75
      );
      if (alternativeIndex >= 0) selectedIndex = alternativeIndex;
    }
    ordered.push(remaining.splice(selectedIndex, 1)[0]);
  }
  return ordered;
};

const sendRequest = async ({ requesterId, recipientId }) => {
  if (!recipientId) {
    throw createError('Recipient user ID is required.', 400);
  }

  const reqIdStr = requesterId.toString();
  const recIdStr = recipientId.toString();

  if (reqIdStr === recIdStr) {
    throw createError(
      'You cannot send a connection request to yourself.',
      400,
    );
  }

  const existingConnection =
    await connectionRepository.findBetweenUsers(
      requesterId,
      recipientId,
    );

  if (existingConnection) {
    if (existingConnection.status === 'accepted') {
      throw createError(
        'You are already connected with this user.',
        409,
      );
    }

    if (existingConnection.status === 'pending') {
      const existingRequester =
        getEntityId(existingConnection.requesterId) ||
        getEntityId(existingConnection.requester);

      if (existingRequester === reqIdStr) {
        throw createError(
          'A connection request has already been sent to this user.',
          409,
        );
      } else {
        throw createError(
          'This user has already sent you a connection request. Please accept it instead.',
          409,
        );
      }
    }

    if (existingConnection.status === 'blocked') {
      throw createError(
        'Unable to send connection request.',
        403,
      );
    }

    // If previously rejected or cancelled, reopen the request
    if (
      existingConnection.status === 'rejected' ||
      existingConnection.status === 'cancelled'
    ) {
      return connectionRepository.updateById(
        existingConnection._id,
        {
          requesterId,
          recipientId,
          requester: requesterId,
          recipient: recipientId,
          status: 'pending',
          rejectedAt: null,
          cancelledAt: null,
          acceptedAt: null,
        },
      );
    }
  }

  return connectionRepository.create({
    requesterId,
    recipientId,
    requester: requesterId,
    recipient: recipientId,
    status: 'pending',
  });
};

const acceptRequest = async ({
  connectionId,
  userId,
}) => {
  const connection =
    await connectionRepository.findById(connectionId);

  if (!connection) {
    throw createError(
      'Connection request not found.',
      404,
    );
  }

  const recipientId =
    getEntityId(connection.recipientId) ||
    getEntityId(connection.recipient);

  if (recipientId !== userId.toString()) {
    throw createError(
      'You are not authorized to accept this request.',
      403,
    );
  }

  if (connection.status === 'accepted') {
    return connection;
  }

  if (connection.status !== 'pending') {
    throw createError(
      'Only pending connection requests can be accepted.',
      400,
    );
  }

  return connectionRepository.updateById(
    connectionId,
    {
      status: 'accepted',
      acceptedAt: new Date(),
    },
  );
};

const rejectRequest = async ({
  connectionId,
  userId,
}) => {
  const connection =
    await connectionRepository.findById(connectionId);

  if (!connection) {
    throw createError(
      'Connection request not found.',
      404,
    );
  }

  const recipientId =
    getEntityId(connection.recipientId) ||
    getEntityId(connection.recipient);

  if (recipientId !== userId.toString()) {
    throw createError(
      'You are not authorized to reject this request.',
      403,
    );
  }

  if (connection.status !== 'pending') {
    throw createError(
      'Only pending connection requests can be rejected.',
      400,
    );
  }

  return connectionRepository.updateById(
    connectionId,
    {
      status: 'rejected',
      rejectedAt: new Date(),
    },
  );
};

const cancelRequest = async ({
  connectionId,
  userId,
}) => {
  const connection =
    await connectionRepository.findById(connectionId);

  if (!connection) {
    throw createError(
      'Connection request not found.',
      404,
    );
  }

  const requesterId =
    getEntityId(connection.requesterId) ||
    getEntityId(connection.requester);

  if (requesterId !== userId.toString()) {
    throw createError(
      'Only the sender can cancel this connection request.',
      403,
    );
  }

  if (connection.status !== 'pending') {
    throw createError(
      'Only pending connection requests can be cancelled.',
      400,
    );
  }

  return connectionRepository.updateById(
    connectionId,
    {
      status: 'cancelled',
      cancelledAt: new Date(),
    },
  );
};

const removeConnection = async ({
  connectionId,
  userId,
}) => {
  const connection =
    await connectionRepository.findById(connectionId);

  if (!connection) {
    throw createError(
      'Connection not found.',
      404,
    );
  }

  const requesterId =
    getEntityId(connection.requesterId) ||
    getEntityId(connection.requester);

  const recipientId =
    getEntityId(connection.recipientId) ||
    getEntityId(connection.recipient);

  const currentUserId = userId.toString();
  const isRequester = requesterId === currentUserId;
  const isRecipient = recipientId === currentUserId;

  if (!isRequester && !isRecipient) {
    throw createError(
      'You are not authorized to remove this connection.',
      403,
    );
  }

  return connectionRepository.deleteById(connectionId);
};

const getMyConnections = async ({
  userId,
  status,
  type,
  page = 1,
  limit = 20,
}) => {
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Math.min(Number(limit) || 20, 100));

  const [connections, total] = await Promise.all([
    connectionRepository.findByUser(userId, {
      status,
      type,
      page: pageNum,
      limit: limitNum,
    }),
    connectionRepository.countByUser(userId, {
      status,
      type,
    }),
  ]);

  return {
    connections,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  };
};

const getConnection = async ({
  connectionId,
  userId,
}) => {
  const connection =
    await connectionRepository.findById(connectionId);

  if (!connection) {
    throw createError(
      'Connection not found.',
      404,
    );
  }

  const requesterId =
    getEntityId(connection.requesterId) ||
    getEntityId(connection.requester);

  const recipientId =
    getEntityId(connection.recipientId) ||
    getEntityId(connection.recipient);

  const currentUserId = userId.toString();
  const isParticipant =
    requesterId === currentUserId || recipientId === currentUserId;

  if (!isParticipant) {
    throw createError(
      'You are not authorized to view this connection.',
      403,
    );
  }

  return connection;
};

const getConnectionStatus = async ({
  userId,
  targetUserId,
}) => {
  if (userId.toString() === targetUserId.toString()) {
    return {
      status: 'self',
      connected: false,
      connection: null,
    };
  }

  const connection =
    await connectionRepository.findBetweenUsers(
      userId,
      targetUserId,
    );

  if (!connection) {
    return {
      status: 'none',
      connected: false,
      connection: null,
    };
  }

  const requesterId =
    getEntityId(connection.requesterId) ||
    getEntityId(connection.requester);

  let statusName = connection.status;
  if (connection.status === 'pending') {
    statusName =
      requesterId === userId.toString()
        ? 'pending_sent'
        : 'pending_received';
  }

  return {
    status: statusName,
    connected: connection.status === 'accepted',
    connection,
  };
};

const areUsersConnected = async (
  userId,
  otherUserId,
) => {
  const connection =
    await connectionRepository.findBetweenUsers(
      userId,
      otherUserId,
    );

  return Boolean(
    connection &&
      connection.status === 'accepted',
  );
};

const getRecommendations = async ({
  userId,
  page = 1,
  limit = 20,
}) => {
  const viewer = await userRepository.findById(userId);
  if (!viewer) throw createError('User not found.', 404);

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Math.min(Number(limit) || 20, 50));
  const [relationships, candidateProfile, employerProfile] = await Promise.all([
    connectionRepository.findRecommendationRelationshipIds(userId),
    jobSeekerProfileRepository.findByUserId(userId),
    employerProfileRepository.findByUserId(userId),
  ]);
  const excludedIds = [
    userId.toString(),
    ...relationships.excludedIds,
    ...(viewer.dismissedConnectionRecommendations || []).map((id) => id.toString()),
  ];
  const candidates = await userRepository.findConnectionRecommendationCandidates({
    excludeIds: excludedIds,
    limit: 2000,
  });
  if (!candidates.length) {
    return {
      recommendations: [],
      pagination: { page: pageNum, limit: limitNum, total: 0, totalPages: 0 },
    };
  }

  const candidateIds = candidates.map((candidate) => candidate._id);
  const [candidateProfiles, employerProfiles, mutualCounts] = await Promise.all([
    jobSeekerProfileRepository.findByUserIds(candidateIds),
    employerProfileRepository.findByUserIds(candidateIds),
    connectionRepository.findMutualConnectionCounts(
      relationships.acceptedIds,
      candidateIds,
    ),
  ]);
  const candidateProfileByUserId = new Map(
    candidateProfiles.map((profile) => [profile.userId.toString(), profile]),
  );
  const employerProfileByUserId = new Map(
    employerProfiles.map((profile) => [profile.userId.toString(), profile]),
  );
  const mutualCountByUserId = new Map(
    mutualCounts.map((result) => [result._id.toString(), result.mutualCount]),
  );
  const viewerRoles = normalizeRoles(viewer);
  const viewerSkills = stringSet([
    ...(candidateProfile?.skills || []),
    ...(candidateProfile?.extractedSkills || []),
  ]);
  const viewerInterests = stringSet(candidateProfile?.interests || []);
  const viewerTerms = tokensFrom(professionalTerms(viewer, candidateProfile, employerProfile));
  const viewerEducation = educationInstitutions(candidateProfile);
  const viewerLocation = profileLocation(viewer, employerProfile);

  const ranked = candidates.map((candidate) => {
    const candidateId = candidate._id.toString();
    const seekerProfile = candidateProfileByUserId.get(candidateId);
    const companyProfile = employerProfileByUserId.get(candidateId);
    const targetRoles = normalizeRoles(candidate);
    const mutualConnections = mutualCountByUserId.get(candidateId) || 0;
    const candidateSkills = stringSet([
      ...(seekerProfile?.skills || []),
      ...(seekerProfile?.extractedSkills || []),
    ]);
    const sharedSkills = [...candidateSkills].filter((skill) => viewerSkills.has(skill));
    const interests = stringSet(seekerProfile?.interests || []);
    const sharedInterests = sharedCount(viewerInterests, interests);
    const professionOverlap = sharedCount(
      viewerTerms,
      tokensFrom(professionalTerms(candidate, seekerProfile, companyProfile)),
    );
    const industryOverlap = sharedCount(
      tokensFrom(employerProfile?.industry || ''),
      tokensFrom(companyProfile?.industry || ''),
    );
    const educationOverlap = sharedCount(
      viewerEducation,
      educationInstitutions(seekerProfile),
    );
    const targetLocation = profileLocation(candidate, companyProfile);
    const locationScore =
      viewerLocation.city && viewerLocation.city === targetLocation.city
        ? 8
        : viewerLocation.country && viewerLocation.country === targetLocation.country
          ? 4
          : 0;
    const skillsScore = Math.min(24, sharedSkills.length * 6);
    const interestsScore = Math.min(12, sharedInterests * 4);
    const professionScore = Math.min(16, professionOverlap * 2);
    const industryScore = industryOverlap > 0 ? Math.min(10, industryOverlap * 2) : 0;
    const educationScore = educationOverlap > 0 ? 8 : 0;
    const mutualScore = Math.min(24, mutualConnections * 6);
    const roleScore = roleFitScore(viewerRoles, targetRoles);
    const score =
      mutualScore +
      skillsScore +
      interestsScore +
      professionScore +
      industryScore +
      educationScore +
      locationScore +
      roleScore +
      activityScore(candidate);
    const group = targetRoles.length > 1
      ? 'dual'
      : targetRoles.includes('employer')
        ? 'employer'
        : 'candidate';
    const location = candidate.location || companyProfile?.location || null;

    return {
      userId: candidateId,
      firstName: candidate.firstName,
      lastName: candidate.lastName,
      role: candidate.role,
      roles: targetRoles,
      profileImage: candidate.profileImage || candidate.avatarUrl || null,
      headline: candidate.headline || seekerProfile?.headline || companyProfile?.industry || '',
      company: companyProfile?.companyName || seekerProfile?.professionalInfo?.company || '',
      location,
      mutualConnections,
      sharedSkills: sharedSkills.slice(0, 3),
      score,
      group,
    };
  });

  const recommendations = diversityOrder(
    ranked.sort((left, right) =>
      right.score - left.score || left.userId.localeCompare(right.userId)
    ),
  )
    .slice((pageNum - 1) * limitNum, pageNum * limitNum)
    .map(({ score, group, ...recommendation }) => recommendation);
  const total = ranked.length;

  return {
    recommendations,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  };
};

const dismissRecommendation = async ({ userId, targetUserId }) => {
  if (userId.toString() === targetUserId.toString()) {
    throw createError('You cannot dismiss your own profile.', 400);
  }

  const updatedUser = await userRepository.updateById(userId, {
    $addToSet: {
      dismissedConnectionRecommendations: targetUserId,
    },
  });
  if (!updatedUser) throw createError('User not found.', 404);

  return { dismissedUserId: targetUserId.toString() };
};

export default {
  sendRequest,
  acceptRequest,
  rejectRequest,
  cancelRequest,
  removeConnection,
  getMyConnections,
  getConnection,
  getConnectionStatus,
  areUsersConnected,
  getRecommendations,
  dismissRecommendation,
};
