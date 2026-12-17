import openaiService from './openai.service.js';

import {
  SYSTEM_PROMPTS,
} from './aiPrompt.js';

import {
  clampNumber,
  normalizeStringArray,
  normalizeText,
  truncateText,
} from './ai.utils.js';

const MAX_JOBS = 100;
const MAX_SKILLS = 50;
const MAX_LOCATIONS = 30;
const MAX_PREFERENCES = 30;

const normalizeList = (
  value,
  maxItems = 30,
) => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter(
      (item) =>
        typeof item === 'string' &&
        item.trim().length > 0,
    )
    .map((item) =>
      truncateText(item.trim(), 1000),
    )
    .slice(0, maxItems);
};

const normalizeProfile = (
  profile = {},
) => ({
  skills: normalizeStringArray(
    profile.skills,
    MAX_SKILLS,
  ),

  experience: truncateText(
    normalizeText(profile.experience),
    12000,
  ),

  education: truncateText(
    normalizeText(profile.education),
    8000,
  ),

  certifications:
    normalizeStringArray(
      profile.certifications,
      MAX_SKILLS,
    ),

  portfolio:
    normalizeText(profile.portfolio),

  github:
    normalizeText(profile.github),

  linkedin:
    normalizeText(profile.linkedin),

  preferredJobTypes:
    normalizeList(
      profile.preferredJobTypes,
      MAX_PREFERENCES,
    ),

  preferredLocations:
    normalizeList(
      profile.preferredLocations,
      MAX_LOCATIONS,
    ),

  expectedSalary:
    profile.expectedSalary ?? null,

  availability:
    normalizeText(
      profile.availability,
    ),
});

const normalizeJob = (
  job = {},
  index,
) => ({
  jobId:
    normalizeText(
      String(
        job.jobId ??
          job.id ??
          index + 1,
      ),
    ),

  title:
    normalizeText(job.title),

  description: truncateText(
    normalizeText(job.description),
    20000,
  ),

  location:
    normalizeText(job.location),

  employmentType:
    normalizeText(job.employmentType),

  workMode:
    normalizeText(job.workMode),

  experienceLevel:
    normalizeText(
      job.experienceLevel,
    ),

  skills: normalizeStringArray(
    job.skills,
    MAX_SKILLS,
  ),

  requirements:
    normalizeList(
      job.requirements,
      50,
    ),

  responsibilities:
    normalizeList(
      job.responsibilities,
      50,
    ),

  benefits:
    normalizeList(
      job.benefits,
      30,
    ),

  salary:
    job.salary ?? null,
});

const normalizeEvidence = (
  value,
) => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter(
      (item) =>
        item &&
        typeof item === 'object',
    )
    .map((item) => ({
      factor: truncateText(
        normalizeText(item.factor),
        500,
      ),

      evidence: truncateText(
        normalizeText(item.evidence),
        1500,
      ),
    }))
    .filter(
      (item) =>
        item.factor &&
        item.evidence,
    )
    .slice(0, 20);
};

const normalizeMatch = (
  result,
  fallbackJobId,
) => ({
  jobId:
    normalizeText(
      String(
        result?.jobId ??
          fallbackJobId,
      ),
    ),

  score: clampNumber(
    result?.score,
    0,
    100,
  ),

  confidence: clampNumber(
    result?.confidence,
    0,
    100,
  ),

  matchedSkills:
    normalizeStringArray(
      result?.matchedSkills,
      MAX_SKILLS,
    ),

  missingSkills:
    normalizeStringArray(
      result?.missingSkills,
      MAX_SKILLS,
    ),

  matchingFactors:
    normalizeStringArray(
      result?.matchingFactors,
      20,
    ),

  gaps:
    normalizeStringArray(
      result?.gaps,
      20,
    ),

  evidence:
    normalizeEvidence(
      result?.evidence,
    ),

  explanation:
    truncateText(
      normalizeText(
        result?.explanation,
      ),
      3000,
    ),
});

const normalizeResults = (
  result,
  jobs,
) => {
  const validJobIds = new Set(
    jobs.map(
      (job) => job.jobId,
    ),
  );

  const matches = Array.isArray(
    result?.matches,
  )
    ? result.matches
    : [];

  const normalized = matches
    .map((match) => {
      const jobId =
        normalizeText(
          String(
            match?.jobId ?? '',
          ),
        );

      if (!validJobIds.has(jobId)) {
        return null;
      }

      return normalizeMatch(
        match,
        jobId,
      );
    })
    .filter(Boolean);

  const seen = new Set();

  return normalized
    .filter((match) => {
      if (
        seen.has(match.jobId)
      ) {
        return false;
      }

      seen.add(match.jobId);
      return true;
    })
    .sort(
      (a, b) =>
        b.score - a.score,
    )
    .map(
      (match, index) => ({
        ...match,
        rank: index + 1,
      }),
    );
};

const validateInput = ({
  profile,
  jobs,
}) => {
  if (
    !profile ||
    typeof profile !== 'object'
  ) {
    const error = new Error(
      'Job seeker profile is required for job matching.',
    );

    error.statusCode = 400;
    error.code = 'PROFILE_REQUIRED';

    throw error;
  }

  if (
    !Array.isArray(jobs) ||
    jobs.length === 0
  ) {
    const error = new Error(
      'At least one job is required for job matching.',
    );

    error.statusCode = 400;
    error.code = 'JOBS_REQUIRED';

    throw error;
  }

  if (jobs.length > MAX_JOBS) {
    const error = new Error(
      `Job count cannot exceed ${MAX_JOBS}.`,
    );

    error.statusCode = 400;
    error.code = 'TOO_MANY_JOBS';

    throw error;
  }
};

const matchJobs = async ({
  profile,
  jobs,
}) => {
  validateInput({
    profile,
    jobs,
  });

  const normalizedProfile =
    normalizeProfile(profile);

  const normalizedJobs =
    jobs.map(normalizeJob);

  const result =
    await openaiService.generateJson({
      systemPrompt:
        SYSTEM_PROMPTS.JOB_MATCHING,

      instructions: `
Match the supplied job seeker profile against all
supplied jobs.

Return ONLY a JSON object with this structure:

{
  "matches": [
    {
      "jobId": "string",
      "score": number,
      "confidence": number,
      "matchedSkills": ["string"],
      "missingSkills": ["string"],
      "matchingFactors": ["string"],
      "gaps": ["string"],
      "evidence": [
        {
          "factor": "string",
          "evidence": "string"
        }
      ],
      "explanation": "string"
    }
  ]
}

Rules:

1. jobId must exactly match a supplied jobId.
2. score must be between 0 and 100.
3. confidence must be between 0 and 100.
4. Match using skills, experience, education,
   certifications, preferences, location, work mode,
   employment type, and other explicitly supplied
   job-relevant information.
5. Do not invent profile information.
6. Do not invent job information.
7. matchedSkills must be supported by the profile.
8. missingSkills must be supported by the job data.
9. Evidence must connect a matching factor to supplied
   profile or job information.
10. Do not infer age, gender, race, religion, nationality,
    disability, political affiliation, or other protected
    characteristics.
11. Do not infer protected characteristics from names,
    locations, organizations, education institutions,
    language, or other indirect information.
12. Do not make employment decisions.
13. The result is a compatibility analysis only.
14. Return valid JSON only.
      `.trim(),

      data: {
        profile:
          normalizedProfile,

        jobs:
          normalizedJobs,
      },
    });

  return normalizeResults(
    result,
    normalizedJobs,
  );
};

const matchJob = async ({
  profile,
  job,
}) => {
  const results =
    await matchJobs({
      profile,
      jobs: [job],
    });

  return results[0] || null;
};

export default {
  matchJobs,
  matchJob,
};