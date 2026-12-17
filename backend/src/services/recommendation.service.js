import jobSeekerProfileRepository from '../repositories/jobSeekerProfile.repository.js';
import applicationRepository from '../repositories/application.repository.js';
import jobRepository from '../repositories/job.repository.js';
import recommendationRepository from '../repositories/recommendation.repository.js';
import candidateRankingService from '../ai/candidateRanking.service.js';
import openaiService from '../ai/openai.service.js';
import aiConfig from '../config/openai.js';
import aiFeaturesService from './aiFeatures.service.js';
import featureAccessService from './featureAccess.service.js';
import { getPagination, buildPaginationMeta } from '../utils/pagination.js';
import {
  clampNumber,
} from '../ai/ai.utils.js';

const normalizeSkillToken = (s = '') =>
  String(s)
    .toLowerCase()
    .replace(/\.js\b/g, 'js')
    .replace(/[^a-z0-9+#]/g, '')
    .trim();

const getSkillVariants = (value) => {
  const token = normalizeSkillToken(value);
  return token.endsWith('js')
    ? [token, token.slice(0, -2)]
    : [token];
};

const normalizeMatchText = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const parseSkillsInput = (skills) => {
  if (!skills) return [];
  const raw = Array.isArray(skills) ? skills : String(skills).split(',');
  return raw.map((s) => String(s).trim()).filter(Boolean);
};

const toPlainObject = (doc) => (doc && typeof doc.toObject === 'function' ? doc.toObject() : doc);

const getJobCompanyName = (job = {}) =>
  job?.employerProfile?.companyName ||
  job?.companyName ||
  job?.company ||
  'this company';

const getExperienceYears = (experience) => {
  const intervals = (Array.isArray(experience) ? experience : [])
    .map((item) => {
      const start = new Date(item.startDate).getTime();
      const end = item.current || !item.endDate
        ? Date.now()
        : new Date(item.endDate).getTime();
      return Number.isFinite(start) && Number.isFinite(end) && end > start
        ? [start, end]
        : null;
    })
    .filter(Boolean)
    .sort((a, b) => a[0] - b[0]);

  let totalMilliseconds = 0;
  let currentInterval = null;
  intervals.forEach(([start, end]) => {
    if (!currentInterval) {
      currentInterval = [start, end];
      return;
    }
    if (start <= currentInterval[1]) {
      currentInterval[1] = Math.max(currentInterval[1], end);
      return;
    }
    totalMilliseconds += currentInterval[1] - currentInterval[0];
    currentInterval = [start, end];
  });
  if (currentInterval) {
    totalMilliseconds += currentInterval[1] - currentInterval[0];
  }

  return totalMilliseconds / (365.25 * 24 * 60 * 60 * 1000);
};

const computeAlgorithmicMatch = (rawProfile = {}, rawJob = {}) => {
  const profile = toPlainObject(rawProfile) || {};
  const job = toPlainObject(rawJob) || {};

  const profileSkillsRaw = Array.from(new Set([
    ...(Array.isArray(profile.skills) ? profile.skills : []),
    ...(Array.isArray(profile.extractedSkills) ? profile.extractedSkills : []),
  ]));
  const profileSkillNorms = profileSkillsRaw.map(normalizeSkillToken).filter(Boolean);
  const rawJobSkills = Array.isArray(job.skills) ? job.skills : [];

  const matchedSkills = [];
  const missingSkills = [];

  rawJobSkills.forEach((originalSkill) => {
    const tokenVariants = getSkillVariants(originalSkill);
    const isMatched = tokenVariants.some((token) =>
      token && profileSkillNorms.some((profileSkill) =>
        getSkillVariants(profileSkill).includes(token),
      ),
    );

    if (isMatched) {
      matchedSkills.push(originalSkill);
    } else {
      missingSkills.push(originalSkill);
    }
  });

  const skillScore =
    rawJobSkills.length > 0
      ? Math.round((matchedSkills.length / rawJobSkills.length) * 60)
      : 0;

  let bonusScore = 0;
  const matchingFactors = [];
  const gaps = [];

  if (matchedSkills.length > 0) {
    matchingFactors.push(
      `Matches ${matchedSkills.length} of ${rawJobSkills.length} required skills (${matchedSkills.join(', ')}).`,
    );
  } else if (rawJobSkills.length > 0) {
    gaps.push(`None of the required skills (${rawJobSkills.slice(0, 4).join(', ')}) are listed yet.`);
  }

  if (missingSkills.length > 0 && matchedSkills.length > 0) {
    gaps.push(`Missing ${missingSkills.length} listed skill${missingSkills.length > 1 ? 's' : ''}: ${missingSkills.join(', ')}.`);
  }

  const jobWorkMode = String(job.workMode || '').toLowerCase();
  const preferredWorkModes = Array.from(new Set([
    ...(profile.preferredWorkModes || []),
    ...(profile.preferences?.workModes || []),
  ])).map((w) => String(w).toLowerCase());
  const preferredJobTypes = Array.from(new Set([
    ...(profile.preferredJobTypes || []),
    ...(profile.preferences?.employmentTypes || []),
  ])).map((type) => String(type).toLowerCase());
  const jobLocation = typeof job.location === 'string'
    ? job.location
    : [job.location?.city, job.location?.country].filter(Boolean).join(', ');
  const profileLocationValue = profile.location || profile.userId?.location;
  const profileLocation = typeof profileLocationValue === 'string'
    ? profileLocationValue
    : [profileLocationValue?.city, profileLocationValue?.country].filter(Boolean).join(', ');
  const preferredLocations = (profile.preferredLocations || []).map((location) =>
    String(location).toLowerCase().trim(),
  );
  const normalizedJobLocation = String(jobLocation || '').toLowerCase();
  const locationMatches = preferredLocations.some((location) =>
    location && normalizedJobLocation.includes(location),
  );

  if (jobWorkMode === 'remote' || String(jobLocation).toLowerCase().includes('remote')) {
    if (preferredWorkModes.includes('remote')) {
      bonusScore += 10;
      matchingFactors.push('Matches the preferred remote work mode.');
    } else if (preferredWorkModes.length > 0) {
      bonusScore -= 6;
      gaps.push('The role is remote, which differs from the stated work-mode preference.');
    } else {
      bonusScore += 5;
      matchingFactors.push('This remote role is accessible regardless of the candidate location.');
    }
  } else if (jobWorkMode && preferredWorkModes.length > 0) {
    if (preferredWorkModes.includes(jobWorkMode)) {
      bonusScore += 8;
      matchingFactors.push(`Preferred work mode (${job.workMode}) matches this opening.`);
    } else {
      bonusScore -= 6;
      gaps.push(`The role's ${job.workMode} work mode differs from the stated preference.`);
    }
  }

  if (locationMatches) {
    bonusScore += 10;
    matchingFactors.push(`The job location matches a preferred location.`);
  } else if (
    profileLocation &&
    normalizedJobLocation &&
    normalizedJobLocation.includes(profileLocation.toLowerCase())
  ) {
    bonusScore += 8;
    matchingFactors.push(`Location aligns with ${jobLocation}.`);
  } else if (preferredLocations.length > 0 && jobLocation && jobWorkMode !== 'remote') {
    bonusScore -= 4;
  }

  const experienceList = Array.isArray(profile.experience) ? profile.experience : [];
  if (experienceList.length > 0) {
    bonusScore += Math.min(experienceList.length * 3, 8);
    matchingFactors.push(
      `${experienceList.length} work experience entr${experienceList.length === 1 ? 'y' : 'ies'} on profile.`,
    );
  } else {
    gaps.push('No work experience entries added yet — add internships or roles to boost your fit.');
  }

  if (job.employmentType && preferredJobTypes.length > 0) {
    if (preferredJobTypes.includes(String(job.employmentType).toLowerCase())) {
      bonusScore += 8;
      matchingFactors.push(`Matches preferred employment type (${job.employmentType}).`);
    } else {
      bonusScore -= 6;
      gaps.push(`The employment type differs from the candidate's stated preference.`);
    }
  }

  if (job.experienceLevel && profile.experienceLevel === job.experienceLevel) {
    bonusScore += 5;
    matchingFactors.push(`Experience level (${job.experienceLevel}) aligns with role requirements.`);
  } else if (job.experienceLevel && experienceList.length > 0) {
    const minimumYearsByLevel = {
      entry: 0,
      junior: 1,
      mid: 2,
      senior: 5,
      lead: 8,
    };
    const minimumYears = minimumYearsByLevel[job.experienceLevel];
    const experienceYears = getExperienceYears(experienceList);

    if (minimumYears !== undefined && experienceYears >= minimumYears) {
      bonusScore += 8;
      matchingFactors.push(
        `About ${Math.floor(experienceYears)} years of experience meet the role's ${job.experienceLevel} level.`,
      );
    } else if (minimumYears !== undefined && experienceYears + 2 < minimumYears) {
      bonusScore -= 10;
      gaps.push(`The listed experience may be below the ${job.experienceLevel} level required.`);
    }
  }

  const educationList = Array.isArray(profile.education) ? profile.education : [];
  const certList = Array.isArray(profile.certifications) ? profile.certifications : [];
  if (educationList.length > 0) {
    bonusScore += 2;
  }
  if (certList.length > 0) {
    bonusScore += 3;
    matchingFactors.push(`${certList.length} certification${certList.length > 1 ? 's' : ''} add credibility.`);
  }

  const jobIndustry =
    job.industry || job.category || job.employerProfile?.industry || '';
  const candidateFields = [
    ...(profile.interests || []),
    profile.headline,
    profile.professionalSummary,
    ...(educationList.map((education) => education.fieldOfStudy || '')),
  ].map(normalizeMatchText).filter(Boolean);
  const industryToken = normalizeMatchText(jobIndustry);
  if (
    industryToken &&
    candidateFields.some((field) =>
      field.includes(industryToken) ||
      industryToken.split(' ').some((word) => word.length > 3 && field.includes(word)),
    )
  ) {
    bonusScore += 10;
    matchingFactors.push(`The candidate's interests or background align with ${jobIndustry}.`);
  }

  const finalScore = clampNumber(skillScore + bonusScore, 0, 99);
  const profileSignals = [
    profileSkillsRaw.length > 0,
    experienceList.length > 0,
    educationList.length > 0,
    Boolean(profile.bio || profile.headline),
  ].filter(Boolean).length;
  const confidence = clampNumber(65 + profileSignals * 8, 65, 97);

  const companyName = getJobCompanyName(job);
  const explanationParts = [];
  if (rawJobSkills.length > 0) {
    explanationParts.push(
      `Your profile matches ${matchedSkills.length} of ${rawJobSkills.length} listed skills for ${job.title || 'this role'} at ${companyName}.`,
    );
  } else {
    explanationParts.push(`Evaluated profile fit for ${job.title || 'this role'} at ${companyName}.`);
  }
  if (missingSkills.length > 0) {
    explanationParts.push(
      `Highlighting or upskilling in ${missingSkills.slice(0, 3).join(', ')} could raise your match score further.`,
    );
  } else if (matchedSkills.length > 0) {
    explanationParts.push('You cover all core technical skills listed for this role.');
  }

  return {
    jobId: (job._id || job.id || '').toString(),
    title: job.title || '',
    score: finalScore,
    confidence,
    matchedSkills,
    missingSkills,
    matchingFactors,
    gaps,
    explanation: explanationParts.join(' '),
  };
};

const getMyRecommendations = async ({
  userId,
  page = 1,
  limit = 20,
  status = 'active',
} = {}) => {
  if (!userId) {
    const error = new Error('User ID is required.');
    error.statusCode = 400;
    throw error;
  }

  const access = await featureAccessService.getAccess(userId);
  const configuredLimit = Number(access.limits.jobMatches);
  const maxMatches = Math.max(0, Math.min(
    access.plan === 'pro' && access.features.advancedRecommendations ? 20 : 3,
    configuredLimit,
  ));
  if (maxMatches === 0) {
    return {
      recommendations: [],
      meta: buildPaginationMeta({ page: Number(page) || 1, limit: 0, total: 0 }),
    };
  }
  const pagination = getPagination(page, Math.min(Number(limit) || 20, maxMatches), 100);

  const [availableRecommendations, total] = await Promise.all([
    recommendationRepository.findByUser(userId, {
      skip: 0,
      limit: maxMatches,
      status,
    }),
    recommendationRepository.countByUser(userId, { status }),
  ]);
  const recommendations = availableRecommendations.slice(
    pagination.skip,
    pagination.skip + pagination.limit,
  );

  return {
    recommendations,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total: Math.min(total, maxMatches),
    }),
  };
};

const getLatestRecommendations = async ({ userId } = {}) => {
  if (!userId) {
    const error = new Error('User ID is required.');
    error.statusCode = 400;
    throw error;
  }

  const recommendation = await recommendationRepository.findLatestByUser(userId);

  return {
    recommendation,
  };
};

const getJobMatches = async ({
  userId,
  page = 1,
  limit = 20,
  skills,
  experienceLevel,
  workMode,
} = {}) => {
  if (!userId) {
    const error = new Error('User ID is required.');
    error.statusCode = 400;
    throw error;
  }

  const access = await featureAccessService.getAccess(userId);
  const configuredLimit = Number(access.limits.jobMatches);
  const planLimit = Math.max(0, Math.min(
    access.plan === 'pro' && access.features.advancedRecommendations ? 20 : 3,
    configuredLimit,
  ));
  const limitNum = Math.max(0, Math.min(Number(limit) || 20, planLimit));

  let profile = await jobSeekerProfileRepository.findByUserId(userId, { populateUser: true });

  // If no profile exists yet in the database, seamlessly use skills/preferences passed in query
  // or fall back to a default profile so the GET endpoint NEVER crashes!
  if (!profile) {
    const rawSkills = skills
      ? (Array.isArray(skills) ? skills : String(skills).split(',').map((s) => s.trim()).filter(Boolean))
      : [];

    profile = {
      userId,
      skills: rawSkills,
      experienceLevel: experienceLevel || 'mid',
      preferences: {
        workModes: workMode ? [workMode] : [],
      },
    };
  } else if (skills) {
    const extraSkills = (Array.isArray(skills) ? skills : String(skills).split(',').map((s) => s.trim()).filter(Boolean));
    profile = {
      ...profile,
      skills: Array.from(new Set([...(profile.skills || []), ...extraSkills])),
    };
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const jobs = await jobRepository.findOpenJobs({ limit: 500 });

  if (!jobs || jobs.length === 0) {
    return {
      matches: [],
      meta: buildPaginationMeta({ page: pageNum, limit: limitNum, total: 0 }),
    };
  }

  const matches = jobs.map((job) => ({
    ...computeAlgorithmicMatch(profile, job),
    job,
  }));
  const sortedMatches = matches
    .filter((match) => match.score >= 10)
    .sort((a, b) => (
      (b.score || 0) - (a.score || 0) ||
      new Date(b.job.publishedAt || b.job.createdAt || 0) -
        new Date(a.job.publishedAt || a.job.createdAt || 0)
    ));
  const accessibleMatches = sortedMatches.slice(0, planLimit);
  const skip = (pageNum - 1) * limitNum;

  return {
    matches: accessibleMatches.slice(skip, skip + limitNum),
    meta: buildPaginationMeta({
      page: pageNum,
      limit: limitNum,
      total: Math.min(sortedMatches.length, planLimit),
    }),
  };
};

const isCandidateCompatibleWithJob = (rawProfile = {}, rawJob = {}) => {
  const profile = toPlainObject(rawProfile) || {};
  const job = toPlainObject(rawJob) || {};
  const preferredJobTypes = Array.from(new Set([
    ...(profile.preferredJobTypes || []),
    ...(profile.preferences?.employmentTypes || []),
  ])).map((value) => String(value).toLowerCase());
  const preferredWorkModes = Array.from(new Set([
    ...(profile.preferredWorkModes || []),
    ...(profile.preferences?.workModes || []),
  ])).map((value) => String(value).toLowerCase());
  const preferredLocations = (profile.preferredLocations || []).map((location) =>
    normalizeMatchText(location),
  );
  const jobWorkMode = String(job.workMode || '').toLowerCase();
  const jobLocation = typeof job.location === 'string'
    ? job.location
    : [job.location?.city, job.location?.country, job.location?.address]
      .filter(Boolean)
      .join(', ');
  const normalizedJobLocation = normalizeMatchText(jobLocation);

  if (
    preferredJobTypes.length > 0 &&
    job.employmentType &&
    !preferredJobTypes.includes(String(job.employmentType).toLowerCase())
  ) {
    return false;
  }
  if (
    preferredWorkModes.length > 0 &&
    jobWorkMode &&
    !preferredWorkModes.includes(jobWorkMode)
  ) {
    return false;
  }
  if (
    preferredLocations.length > 0 &&
    jobWorkMode !== 'remote' &&
    !preferredLocations.some((location) => normalizedJobLocation.includes(location))
  ) {
    return false;
  }

  return true;
};

const getJobMatch = async ({
  userId,
  jobId,
  skills,
} = {}) => {
  if (!userId || !jobId) {
    const error = new Error('User ID and Job ID are required.');
    error.statusCode = 400;
    throw error;
  }

  await featureAccessService.requireProFeature(userId, 'detailedMatchAnalysis');

  const [existingProfile, job] = await Promise.all([
    jobSeekerProfileRepository.findByUserId(userId, { populateUser: true }),
    jobRepository.findById(jobId),
  ]);

  if (!job) {
    const error = new Error('Job not found.');
    error.statusCode = 404;
    error.code = 'JOB_NOT_FOUND';
    throw error;
  }

  let profile = toPlainObject(existingProfile);
  const extraSkills = parseSkillsInput(skills);

  if (!profile) {
    profile = {
      userId,
      skills: extraSkills,
    };
  } else if (extraSkills.length > 0) {
    profile = {
      ...profile,
      skills: Array.from(new Set([...(profile.skills || []), ...extraSkills])),
    };
  }

  return {
    match: computeAlgorithmicMatch(profile, job),
  };
};

const buildTailoredGuidance = ({ profile, job, match, mode }) => {
  const company = getJobCompanyName(job);
  const title = job.title || 'this role';
  const headline = profile.headline || profile.title || 'motivated professional';
  const experience = Array.isArray(profile.experience) ? profile.experience : [];
  const projects = Array.isArray(profile.projects) ? profile.projects : [];
  const certifications = Array.isArray(profile.certifications) ? profile.certifications : [];
  const education = Array.isArray(profile.education) ? profile.education : [];
  const requirements = Array.isArray(job.requirements) ? job.requirements : [];
  const responsibilities = Array.isArray(job.responsibilities) ? job.responsibilities : [];

  const matched = match.matchedSkills || [];
  const missing = match.missingSkills || [];

  if (mode === 'resume') {
    const expSnippet = experience[0]
      ? `bringing experience as ${experience[0].position || 'a team contributor'}${experience[0].company ? ` at ${experience[0].company}` : ''}`
      : 'with hands-on project and academic foundation';

    const eduSnippet = education[0]
      ? ` backed by ${education[0].degree || 'a degree'}${education[0].fieldOfStudy ? ` in ${education[0].fieldOfStudy}` : ''}${education[0].institution ? ` from ${education[0].institution}` : ''}`
      : '';

    const skillsPhrase = matched.length > 0
      ? matched.slice(0, 5).join(', ')
      : (profile.skills || []).slice(0, 4).join(', ') || 'core industry tools';

    const summary = `${headline} ${expSnippet}${eduSnippet}. Proven track record applying ${skillsPhrase} to deliver reliable results aligned with ${company}'s goals for the ${title} role.${responsibilities[0] ? ` Ready to contribute directly to ${responsibilities[0].replace(/\.$/, '').toLowerCase()}.` : ''}`;

    const bulletSuggestions = [];
    if (experience[0]) {
      bulletSuggestions.push(
        `Reframe your "${experience[0].position || 'recent role'}" bullet points to lead with measurable outcomes using ${matched.slice(0, 3).join(', ') || 'your core technical skills'}.`,
      );
    } else {
      bulletSuggestions.push(
        `Add a "Relevant Projects" section right under your summary showcasing concrete deliverables built with ${matched.slice(0, 3).join(', ') || skillsPhrase}.`,
      );
    }

    if (responsibilities.length > 0) {
      bulletSuggestions.push(
        `Mirror the job's priority focus: "${responsibilities[0]}" by citing a specific feature, metric, or workflow you shipped.`,
      );
    }

    if (requirements.length > 0) {
      bulletSuggestions.push(
        `Explicitly address key requirement "${requirements[0]}" near the top third of your resume so ATS and recruiters spot it immediately.`,
      );
    }

    if (missing.length > 0) {
      bulletSuggestions.push(
        `If you have coursework, personal projects, or adjacent experience in ${missing.slice(0, 3).join(', ')}, add them clearly under Skills & Projects.`,
      );
    }

    const keywordsToInclude = Array.from(
      new Set([...matched, ...missing, ...(job.skills || [])]),
    ).slice(0, 10);

    const text = [
      `Tailored Professional Summary:\n${summary}`,
      bulletSuggestions.length
        ? `\nResume Bullet Improvements:\n${bulletSuggestions.map((b, i) => `${i + 1}. ${b}`).join('\n')}`
        : '',
      keywordsToInclude.length
        ? `\nPriority ATS Keywords to Include:\n${keywordsToInclude.join(' • ')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    return {
      title: 'Tailored resume summary',
      summary,
      bulletSuggestions,
      keywordsToInclude,
      text,
    };
  }

  if (mode === 'cover') {
    const skillsPhrase = matched.slice(0, 4).join(', ') || (profile.skills || []).slice(0, 4).join(', ') || 'relevant technical skills';
    const text = `Dear ${company} Hiring Team,\n\nI am excited to apply for the ${title} position. With my background as a ${headline} and hands-on capabilities in ${skillsPhrase}, I am confident I can make an immediate impact on your team.\n\n${experience[0] ? `In my role at ${experience[0].company || 'my previous organization'}, I strengthened my practical execution while delivering user-focused work.` : 'Through dedicated projects and continuous skill development, I have built strong problem-solving habits aligned with your requirements.'} I would welcome the chance to discuss how my skills align with ${company}'s upcoming priorities.\n\nBest regards`;
    return {
      title: 'Tailored cover note',
      summary: text,
      bulletSuggestions: [],
      keywordsToInclude: matched,
      text,
    };
  }

  // mode === 'standout'
  const strategies = [];

  if (matched.length > 0) {
    strategies.push(
      `Lead with your strongest overlap (${matched.slice(0, 4).join(', ')}): open your application note and top resume bullets with concrete results using these exact tools.`,
    );
  } else {
    strategies.push(
      `Update your profile skills to reflect any experience with ${(job.skills || []).slice(0, 4).join(', ') || 'the role requirements'} before submitting your application.`,
    );
  }

  if (projects.length > 0) {
    const projName = projects[0].title || projects[0].name || 'your featured project';
    strategies.push(
      `Spotlight your project "${projName}" with live links, architecture choices, and outcomes that directly relate to ${title}.`,
    );
  } else if (experience.length > 0) {
    strategies.push(
      `Quantify impact from ${experience[0].company || 'your past experience'} (e.g., latency reduced, users served, features shipped) rather than listing generic duties.`,
    );
  } else {
    strategies.push(
      `Attach a portfolio link or live demo repo alongside your CV so ${company} can evaluate your practical skills quickly.`,
    );
  }

  if (missing.length > 0) {
    strategies.push(
      `Proactively bridge skill gaps (${missing.slice(0, 3).join(', ')}): mention transferable experience or a small sample project demonstrating fast ramp-up.`,
    );
  } else if (certifications.length > 0) {
    strategies.push(
      `Highlight your credentials (${certifications.slice(0, 2).map((c) => (typeof c === 'string' ? c : c.name)).filter(Boolean).join(', ')}) to differentiate yourself from similar applicants.`,
    );
  }

  strategies.push(
    `Personalize outreach to ${company}: reference ${responsibilities[0] ? `"${responsibilities[0].replace(/\.$/, '')}"` : `the ${title} scope`} when messaging the recruiter to show genuine preparation.`,
  );

  const text = strategies.map((s, idx) => `${idx + 1}. ${s}`).join('\n\n');

  return {
    title: 'How to stand out',
    summary: strategies[0],
    bulletSuggestions: strategies,
    keywordsToInclude: missing.length ? missing : matched,
    text,
  };
};

const tailorForJob = async ({ userId, jobId, mode = 'resume', skills } = {}) => {
  if (!userId || !jobId) {
    const error = new Error('User ID and Job ID are required.');
    error.statusCode = 400;
    throw error;
  }

  await featureAccessService.requireProFeature(userId, 'resumeGuidance');
  const aiSettings = await aiFeaturesService.requireFeature('resumeGuidance');

  const [existingProfile, jobDoc] = await Promise.all([
    jobSeekerProfileRepository.findByUserId(userId),
    jobRepository.findById(jobId),
  ]);

  if (!jobDoc) {
    const error = new Error('Job not found.');
    error.statusCode = 404;
    error.code = 'JOB_NOT_FOUND';
    throw error;
  }

  const job = toPlainObject(jobDoc);
  let profile = toPlainObject(existingProfile) || { userId, skills: [] };
  const extraSkills = parseSkillsInput(skills);
  if (extraSkills.length > 0) {
    profile = {
      ...profile,
      skills: Array.from(new Set([...(profile.skills || []), ...extraSkills])),
    };
  }

  const match = computeAlgorithmicMatch(profile, job);
  const deterministic = buildTailoredGuidance({ profile, job, match, mode });

  if (aiSettings.providerEnabled && aiConfig.enabled) {
    try {
      const promptMap = {
        resume: 'Write a tailored 3-4 sentence resume professional summary positioning this candidate for the job, plus 3 short concrete bullet point suggestions. Highlight matching skills.',
        cover: 'Write a concise, tailored cover note (max 160 words) for this candidate applying to this job.',
        standout: 'Give 4 concrete, numbered suggestions for how this candidate can stand out for this specific job (skills to highlight, projects/experience to emphasize, gaps to address, recruiter outreach tip).',
      };

      const aiText = await openaiService.generateText({
        instructions: promptMap[mode] || promptMap.resume,
        data: {
          candidateProfile: {
            headline: profile.headline || '',
            skills: profile.skills || [],
            experience: profile.experience || [],
            education: profile.education || [],
            certifications: profile.certifications || [],
            projects: profile.projects || [],
          },
          job: {
            title: job.title,
            company: getJobCompanyName(job),
            skills: job.skills || [],
            requirements: job.requirements || [],
            responsibilities: job.responsibilities || [],
            description: job.description || '',
          },
          matchSummary: {
            score: match.score,
            matchedSkills: match.matchedSkills,
            missingSkills: match.missingSkills,
          },
        },
      });

      if (aiText && aiText.trim()) {
        return {
          mode,
          jobId: match.jobId,
          score: match.score,
          matchedSkills: match.matchedSkills,
          missingSkills: match.missingSkills,
          ...deterministic,
          text: aiText.trim(),
          usedAi: true,
        };
      }
    } catch {
      // Fallback seamlessly to structured profile-aware guidance
    }
  }

  return {
    mode,
    jobId: match.jobId,
    score: match.score,
    matchedSkills: match.matchedSkills,
    missingSkills: match.missingSkills,
    ...deterministic,
    usedAi: false,
  };
};

const formatSalaryText = (salary) => {
  if (!salary || (salary.min == null && salary.max == null)) {
    return 'Not specified in this listing.';
  }
  const currency = salary.currency || 'ETB';
  const period = salary.period ? ` per ${salary.period}` : '';
  if (salary.min != null && salary.max != null) {
    return `${currency} ${Number(salary.min).toLocaleString()} – ${Number(salary.max).toLocaleString()}${period}.`;
  }
  if (salary.min != null) {
    return `From ${currency} ${Number(salary.min).toLocaleString()}${period}.`;
  }
  return `Up to ${currency} ${Number(salary.max).toLocaleString()}${period}.`;
};

const buildDeterministicJobAnswer = ({ job, profile, match, question }) => {
  const q = String(question || '').toLowerCase();
  const company = getJobCompanyName(job);
  const skills = Array.isArray(job.skills) ? job.skills : [];
  const requirements = Array.isArray(job.requirements) ? job.requirements : [];
  const responsibilities = Array.isArray(job.responsibilities) ? job.responsibilities : [];
  const benefits = Array.isArray(job.benefits) ? job.benefits : [];
  const loc =
    job.workMode === 'remote'
      ? 'Remote'
      : [job.location?.city, job.location?.country].filter(Boolean).join(', ') || 'Not specified';

  if (/(match|fit|qualif|eligible|ready|chance|score|my profile|compare)/.test(q)) {
    const parts = [
      `Your current match score for **${job.title}** at **${company}** is **${match.score}%**.`,
      match.matchedSkills.length
        ? `Matched skills: ${match.matchedSkills.join(', ')}.`
        : 'None of the listed job skills currently appear on your profile.',
      match.missingSkills.length
        ? `Skills to strengthen or highlight: ${match.missingSkills.join(', ')}.`
        : 'You cover every required skill listed for this opening.',
    ];
    if (requirements.length) {
      parts.push(`Key requirements: ${requirements.slice(0, 3).join('; ')}.`);
    }
    return parts.join('\n\n');
  }

  if (/(skill|tech|stack|tool|language|framework)/.test(q)) {
    if (!skills.length) {
      return `**${job.title}** at **${company}** does not list specific required skill tags. Check the description for details:\n${job.description || ''}`;
    }
    const base = `Required skills for **${job.title}**: ${skills.join(', ')}.`;
    if (match.matchedSkills.length || match.missingSkills.length) {
      return `${base}\n\nFrom your profile: you already have ${match.matchedSkills.length ? match.matchedSkills.join(', ') : 'none of these listed yet'}${match.missingSkills.length ? `; missing: ${match.missingSkills.join(', ')}` : ''}.`;
    }
    return base;
  }

  if (/(require|qualification|degree|criteria|need)/.test(q) && !/responsibilit|dut|day|do /.test(q)) {
    return requirements.length
      ? `Requirements for **${job.title}**:\n• ${requirements.join('\n• ')}`
      : `No separate requirements list was provided. Here is the role overview:\n${job.description || 'Not specified.'}`;
  }

  if (/(responsibilit|duties|day to day|day-to-day|will i do|role involve|tasks)/.test(q)) {
    return responsibilities.length
      ? `Key responsibilities for **${job.title}**:\n• ${responsibilities.join('\n• ')}`
      : `No separate responsibilities list was provided. Role description:\n${job.description || 'Not specified.'}`;
  }

  if (/(benefit|perk|insurance|bonus|allowance|leave|vacation)/.test(q)) {
    return benefits.length
      ? `Benefits offered for **${job.title}** at **${company}**:\n• ${benefits.join('\n• ')}`
      : `This listing does not specify separate benefits or perks.`;
  }

  if (/(salary|pay|compensation|stipend|wage|money|how much)/.test(q)) {
    return `Compensation for **${job.title}**: ${formatSalaryText(job.salary)}`;
  }

  if (/(work mode|remote|hybrid|onsite|on-site|location|where|city|country|office)/.test(q)) {
    return `Work mode: **${job.workMode || 'Not specified'}** | Location: **${loc}**${job.location?.address ? ` (${job.location.address})` : ''}.`;
  }

  if (/(deadline|close|when|apply|expire|date|opening|vacanc|position)/.test(q)) {
    const deadline = job.applicationDeadline
      ? new Date(job.applicationDeadline).toLocaleString()
      : 'No closing deadline specified (open until filled)';
    return `Openings: **${job.openings || job.vacancies || 1}** | Employment type: **${job.employmentType || 'Full-time'}** | Application deadline: **${deadline}**.`;
  }

  if (/(company|about|employer|website|industry)/.test(q)) {
    const desc = job.employerProfile?.companyDescription || 'No company description provided.';
    const site = job.employerProfile?.website ? `\nWebsite: ${job.employerProfile.website}` : '';
    return `**${company}** (${job.employerProfile?.industry || 'Industry not specified'})\n${desc}${site}`;
  }

  // Comprehensive summary fallback for general questions
  const summaryLines = [
    `**${job.title}** at **${company}** (${job.workMode || 'onsite'} · ${loc} · ${job.experienceLevel || 'mid'} level)`,
    job.description ? `\n${job.description}` : '',
    skills.length ? `\nSkills: ${skills.join(', ')}` : '',
    requirements.length ? `\nRequirements:\n• ${requirements.slice(0, 4).join('\n• ')}` : '',
    responsibilities.length ? `\nResponsibilities:\n• ${responsibilities.slice(0, 4).join('\n• ')}` : '',
    benefits.length ? `\nBenefits:\n• ${benefits.slice(0, 4).join('\n• ')}` : '',
    `\nSalary: ${formatSalaryText(job.salary)}`,
  ];

  return summaryLines.filter(Boolean).join('\n');
};

const askAboutJob = async ({ userId, jobId, question, history = [] } = {}) => {
  if (!jobId || !question) {
    const error = new Error('Job ID and question are required.');
    error.statusCode = 400;
    throw error;
  }

  const [existingProfile, jobDoc] = await Promise.all([
    userId ? jobSeekerProfileRepository.findByUserId(userId) : Promise.resolve(null),
    jobRepository.findById(jobId),
  ]);

  if (!jobDoc) {
    const error = new Error('Job not found.');
    error.statusCode = 404;
    error.code = 'JOB_NOT_FOUND';
    throw error;
  }

  if (userId) {
    const access = await featureAccessService.getAccess(userId);
    await featureAccessService.consumeLimit(userId, 'askAi', access.limits.askAi);
  }

  const job = toPlainObject(jobDoc);
  const profile = toPlainObject(existingProfile) || { userId, skills: [] };
  const match = computeAlgorithmicMatch(profile, job);

  if (aiConfig.enabled) {
    try {
      const jobContext = {
        title: job.title,
        company: getJobCompanyName(job),
        description: job.description,
        skills: job.skills || [],
        requirements: job.requirements || [],
        responsibilities: job.responsibilities || [],
        benefits: job.benefits || [],
        workMode: job.workMode,
        employmentType: job.employmentType,
        experienceLevel: job.experienceLevel,
        location: job.location,
        salary: job.salary,
        openings: job.openings,
        applicationDeadline: job.applicationDeadline,
        companyDescription: job.employerProfile?.companyDescription,
        companyWebsite: job.employerProfile?.website,
      };

      const candidateContext = userId
        ? {
            headline: profile.headline || '',
            skills: profile.skills || [],
            experience: profile.experience || [],
            education: profile.education || [],
            matchScore: match.score,
            matchedSkills: match.matchedSkills,
            missingSkills: match.missingSkills,
          }
        : null;

      const systemMessage = [
        'You are a helpful, conversational AI career assistant for the GoldHire job platform.',
        'Answer the user naturally and directly using the job listing details (and candidate profile if provided).',
        'If a specific detail is not mentioned in the job listing, say so clearly and never invent fake numbers or policies.',
        'Keep responses clear, practical, and concise.',
        'Use plain text formatting. Do not output Markdown markers such as **, *, _, #, or [text](url). Use short labels and simple hyphen bullets instead.',
        `\nJOB DETAILS:\n${JSON.stringify(jobContext)}`,
        candidateContext ? `\nCANDIDATE PROFILE:\n${JSON.stringify(candidateContext)}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const conversationHistory = (Array.isArray(history) ? history : [])
        .slice(-8)
        .filter((m) => m && typeof m.content === 'string')
        .map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: m.content,
        }));

      const answer = await openaiService.generateChat({
        messages: [
          { role: 'system', content: systemMessage },
          ...conversationHistory,
          { role: 'user', content: question },
        ],
        temperature: 0.4,
        maxTokens: 900,
      });

      if (answer && answer.trim()) {
        return {
          answer: answer.trim(),
          usedAi: true,
        };
      }
    } catch (aiErr) {
      console.warn('Ask AI live chat error, using fallback:', aiErr?.message);
    }
  }

  return {
    answer: buildDeterministicJobAnswer({ job, profile, match, question }),
    usedAi: false,
  };
};

const generateRecommendations = async (arg1, arg2) => {
  const automatic = Boolean(
    (typeof arg1 === 'object' && arg1?.automatic) || arg2?.automatic,
  );
  const aiSettings = automatic
    ? await aiFeaturesService.requireFeature('autoMatching')
    : null;
  const userId = (typeof arg1 === 'object' && arg1?.userId) ? arg1.userId : arg1;
  const limit = (typeof arg1 === 'object' && arg1?.limit) || arg2?.limit || 10;
  const passedSkills = (typeof arg1 === 'object' && arg1?.skills) || arg2?.skills;

  if (!userId) {
    const error = new Error('User ID is required.');
    error.statusCode = 400;
    throw error;
  }

  let profile = await jobSeekerProfileRepository.findByUserId(userId, { populateUser: true });

  // If no profile exists yet, auto-create a basic profile with provided skills so recommendations work immediately!
  if (!profile) {
    const rawSkills = passedSkills
      ? (Array.isArray(passedSkills) ? passedSkills : String(passedSkills).split(',').map((s) => s.trim()).filter(Boolean))
      : [];

    try {
      profile = await jobSeekerProfileRepository.createOrUpdate(userId, {
        skills: rawSkills,
        headline: 'Job Seeker',
      });
    } catch {
      profile = { userId, skills: rawSkills };
    }
  }

  const jobs = await jobRepository.findOpenJobs({ limit: 500 });

  if (!jobs || jobs.length === 0) {
    return { recommendations: [] };
  }

  const matches = jobs.map((job) => computeAlgorithmicMatch(profile, job));

  const access = await featureAccessService.getAccess(userId);
  const maxMatches = Math.max(0, Math.min(
    access.plan === 'pro' && access.features.advancedRecommendations ? 20 : 3,
    Number(access.limits.jobMatches),
  ));
  const targetLimit = Math.max(0, Math.min(Number(limit) || 10, maxMatches));

  const sortedMatches = (matches || [])
    .filter((item) => (
      item &&
      item.jobId &&
      item.score >= (aiSettings?.matchingThreshold || 10)
    ))
    .sort((a, b) => (b.score || 0) - (a.score || 0))
    .slice(0, targetLimit);

  // Persist top recommendations into the database
  const createdRecommendations = [];
  for (const m of sortedMatches) {
    const rec = await recommendationRepository.upsertJobRecommendation({
        user: userId,
        userId,
        type: 'job',
        targetId: m.jobId,
        job: m.jobId,
        score: m.score,
        reason: m.explanation || '',
        matchedSkills: m.matchedSkills || [],
        missingSkills: m.missingSkills || [],
        metadata: {
          confidence: m.confidence,
          matchingFactors: m.matchingFactors,
          gaps: m.gaps,
        },
        model: 'algorithmic',
        status: 'active',
      });
    if (rec) createdRecommendations.push(rec);
  }

  return {
    recommendations: createdRecommendations.length > 0 ? createdRecommendations : sortedMatches,
  };
};

const rankCandidates = async ({
  jobId,
  candidateIds,
  employerId,
  limit = 20,
  scope = 'all',
} = {}) => {
  if (!jobId) {
    const error = new Error('Job ID is required.');
    error.statusCode = 400;
    throw error;
  }

  await featureAccessService.requireProFeature(employerId, 'candidateRanking');
  if (!Array.isArray(candidateIds) || candidateIds.length === 0) {
    await featureAccessService.requireProFeature(employerId, 'candidateDiscovery');
  }
  await aiFeaturesService.requireFeature('candidateRanking');

  const job = await jobRepository.findByIdForOwner(jobId, employerId);

  if (!job) {
    const error = new Error('Job not found or you are not authorized to view it.');
    error.statusCode = 404;
    error.code = 'JOB_NOT_FOUND';
    throw error;
  }

  let profiles = [];

  if (Array.isArray(candidateIds) && candidateIds.length > 0) {
    profiles = await Promise.all(
      candidateIds.map((cId) => jobSeekerProfileRepository.findByUserId(cId)),
    );
  } else if (scope === 'applicants') {
    const applicantIds = await applicationRepository.findApplicantIdsByJob(jobId);
    if (applicantIds.length > 0) {
      profiles = await jobSeekerProfileRepository.findMany(
        { userId: { $in: applicantIds } },
        { limit: 100 },
      );
    }
  } else {
    profiles = await jobSeekerProfileRepository.findMany({}, { limit: 100 });
  }

  const candidatesWithProfiles = profiles
    .filter(Boolean)
    .map((profile) => ({
      candidateId: (profile.userId?._id || profile.userId || profile.user || profile._id || '').toString(),
      candidateName: profile.userId?.firstName ? `${profile.userId.firstName} ${profile.userId.lastName || ''}`.trim() : 'Candidate',
      profile,
    }));

  if (candidatesWithProfiles.length === 0) {
    return { ranking: [] };
  }

  let ranking = [];

  try {
    ranking = await candidateRankingService.rankCandidates({
      job,
      candidates: candidatesWithProfiles.map((c) => ({
        candidateId: c.candidateId,
        ...c.profile,
      })),
    });
  } catch {
    ranking = candidatesWithProfiles.map((c) => {
      const match = computeAlgorithmicMatch(c.profile, job);
      return {
        candidateId: c.candidateId,
        candidateName: c.candidateName,
        score: match.score,
        matchedSkills: match.matchedSkills,
        missingSkills: match.missingSkills,
        explanation: match.explanation,
      };
    });
  }

  const sortedRanking = (ranking || [])
    .map((item) => {
      const candidate = candidatesWithProfiles.find(
        (profile) => profile.candidateId === item.candidateId,
      );
      const profile = candidate?.profile || {};
      const user = profile.userId && typeof profile.userId === 'object'
        ? profile.userId
        : null;

      return {
        ...item,
        candidateName: item.candidateName || candidate?.candidateName || 'Candidate',
        candidateAvatar:
          item.candidateAvatar ||
          user?.profileImage ||
          user?.avatarUrl ||
          user?.avatar ||
          undefined,
        candidateRole:
          item.candidateRole ||
          profile.headline ||
          user?.headline ||
          'Candidate',
      };
    })
    .sort((a, b) => (b.score || 0) - (a.score || 0))
    .slice(0, Math.min(Number(limit) || 20, 50));

  return {
    ranking: sortedRanking,
  };
};

export default {
  getMyRecommendations,
  getLatestRecommendations,
  getJobMatches,
  getJobMatch,
  tailorForJob,
  askAboutJob,
  generateRecommendations,
  rankCandidates,
  computeAlgorithmicMatch,
  scoreCandidatesForJob: ({ job, candidates = [] }) =>
    candidates.map((profile) => ({
      profile,
      match: computeAlgorithmicMatch(profile, job),
    })),
  isCandidateCompatibleWithJob,
};
