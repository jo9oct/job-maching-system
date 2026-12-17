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

const MAX_CANDIDATES = 100;
const MAX_SKILLS = 50;
const MAX_REQUIREMENTS = 50;
const MAX_RESUME_LENGTH = 30000;

const normalizeList = (
  value,
  maxItems = MAX_REQUIREMENTS,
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
      truncateText(item.trim(), 2000),
    )
    .slice(0, maxItems);
};

const normalizeJob = (job = {}) => ({
  title: normalizeText(job.title),

  description: truncateText(
    normalizeText(job.description),
    20000,
  ),

  skills: normalizeStringArray(
    job.skills,
    MAX_SKILLS,
  ),

  requirements: normalizeList(
    job.requirements,
  ),

  responsibilities: normalizeList(
    job.responsibilities,
  ),

  experienceLevel:
    normalizeText(job.experienceLevel),

  employmentType:
    normalizeText(job.employmentType),

  workMode:
    normalizeText(job.workMode),
});

const normalizeCandidate = (
  candidate = {},
  index,
) => ({
  candidateId:
    normalizeText(
      String(
        candidate.candidateId ??
          candidate.id ??
          index + 1,
      ),
    ),

  resume: truncateText(
    normalizeText(
      candidate.resume ??
        candidate.resumeText ??
        '',
    ),
    MAX_RESUME_LENGTH,
  ),

  skills: normalizeStringArray(
    candidate.skills,
    MAX_SKILLS,
  ),

  experience: truncateText(
    normalizeText(candidate.experience),
    12000,
  ),

  education: truncateText(
    normalizeText(candidate.education),
    8000,
  ),

  certifications:
    normalizeStringArray(
      candidate.certifications,
      MAX_SKILLS,
    ),
});

const normalizeEvidence = (value) => {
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
      requirement: truncateText(
        normalizeText(item.requirement),
        1000,
      ),

      evidence: truncateText(
        normalizeText(item.evidence),
        2000,
      ),
    }))
    .filter(
      (item) =>
        item.requirement &&
        item.evidence,
    )
    .slice(0, MAX_REQUIREMENTS);
};

const normalizeCandidateResult = (
  result,
  fallbackId,
) => ({
  candidateId:
    normalizeText(
      String(
        result?.candidateId ??
          fallbackId,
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

  strengths:
    normalizeStringArray(
      result?.strengths,
      20,
    ),

  gaps:
    normalizeStringArray(
      result?.gaps,
      20,
    ),

  relevantExperience:
    normalizeStringArray(
      result?.relevantExperience,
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

const normalizeRankingResult = (
  result,
  candidates,
) => {
  const candidateMap = new Map(
    candidates.map(
      (candidate) => [
        candidate.candidateId,
        candidate,
      ],
    ),
  );

  const rankedCandidates =
    Array.isArray(
      result?.candidates,
    )
      ? result.candidates
      : [];

  const normalized = rankedCandidates
    .map((candidate) => {
      const candidateId =
        normalizeText(
          String(
            candidate?.candidateId ?? '',
          ),
        );

      if (
        !candidateMap.has(candidateId)
      ) {
        return null;
      }

      return normalizeCandidateResult(
        candidate,
        candidateId,
      );
    })
    .filter(Boolean);

  const seen = new Set();

  const unique = normalized.filter(
    (candidate) => {
      if (
        seen.has(
          candidate.candidateId,
        )
      ) {
        return false;
      }

      seen.add(
        candidate.candidateId,
      );

      return true;
    },
  );

  return unique
    .sort(
      (a, b) =>
        b.score - a.score,
    )
    .map(
      (candidate, index) => ({
        ...candidate,
        rank: index + 1,
      }),
    );
};

const validateInput = ({
  job,
  candidates,
}) => {
  if (
    !job ||
    typeof job !== 'object'
  ) {
    const error = new Error(
      'Job information is required for candidate ranking.',
    );

    error.statusCode = 400;
    error.code = 'JOB_INFORMATION_REQUIRED';

    throw error;
  }

  if (
    !Array.isArray(candidates) ||
    candidates.length === 0
  ) {
    const error = new Error(
      'At least one candidate is required for ranking.',
    );

    error.statusCode = 400;
    error.code = 'CANDIDATES_REQUIRED';

    throw error;
  }

  if (
    candidates.length >
    MAX_CANDIDATES
  ) {
    const error = new Error(
      `Candidate count cannot exceed ${MAX_CANDIDATES}.`,
    );

    error.statusCode = 400;
    error.code = 'TOO_MANY_CANDIDATES';

    throw error;
  }
};

const rankCandidates = async ({
  job,
  candidates,
}) => {
  validateInput({
    job,
    candidates,
  });

  const normalizedJob =
    normalizeJob(job);

  const normalizedCandidates =
    candidates.map(
      normalizeCandidate,
    );

  const result =
    await openaiService.generateJson({
      systemPrompt:
        SYSTEM_PROMPTS.CANDIDATE_RANKING,

      instructions: `
Compare all supplied candidates against the supplied job.

Return ONLY a JSON object using this structure:

{
  "candidates": [
    {
      "candidateId": "string",
      "score": number,
      "confidence": number,
      "matchedSkills": ["string"],
      "missingSkills": ["string"],
      "strengths": ["string"],
      "gaps": ["string"],
      "relevantExperience": ["string"],
      "evidence": [
        {
          "requirement": "string",
          "evidence": "string"
        }
      ],
      "explanation": "string"
    }
  ]
}

Rules:

1. Return at most one result for each supplied candidate.
2. candidateId must exactly match a supplied candidateId.
3. score must be between 0 and 100.
4. confidence must be between 0 and 100.
5. Compare candidates using only job-relevant information.
6. Use supplied skills, experience, education,
   certifications, resume content, and job requirements.
7. Do not invent candidate information.
8. Do not invent job requirements.
9. matchedSkills must be supported by the candidate data.
10. missingSkills must be based on the supplied job data.
11. Evidence must connect job requirements to supplied
    candidate information.
12. Do not use age, gender, race, religion, nationality,
    disability, political affiliation, or other protected
    characteristics.
13. Do not infer protected characteristics from names,
    locations, photos, schools, organizations, or language.
14. Do not make a final hiring decision.
15. The explanation must describe the job-related evidence.
16. Return valid JSON only.
      `.trim(),

      data: {
        job: normalizedJob,
        candidates:
          normalizedCandidates,
      },
    });

  return normalizeRankingResult(
    result,
    normalizedCandidates,
  );
};

const rankCandidate = async ({
  job,
  candidate,
}) => {
  const results =
    await rankCandidates({
      job,
      candidates: [candidate],
    });

  return results[0] || null;
};

export default {
  rankCandidates,
  rankCandidate,
};