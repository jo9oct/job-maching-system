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

const MAX_RESUME_LENGTH = 30000;
const MAX_JOB_DESCRIPTION_LENGTH = 20000;
const MAX_REQUIREMENTS = 50;
const MAX_SKILLS = 50;

const normalizeRequirementList = (requirements) => {
  if (!Array.isArray(requirements)) {
    return [];
  }

  return requirements
    .filter(
      (item) =>
        typeof item === 'string' &&
        item.trim().length > 0,
    )
    .map((item) =>
      truncateText(item.trim(), 2000),
    )
    .slice(0, MAX_REQUIREMENTS);
};

const buildJobData = (job = {}) => ({
  title: normalizeText(job.title),
  description: truncateText(
    normalizeText(job.description),
    MAX_JOB_DESCRIPTION_LENGTH,
  ),
  skills: normalizeStringArray(
    job.skills,
    MAX_SKILLS,
  ),
  requirements: normalizeRequirementList(
    job.requirements,
  ),
  responsibilities:
    normalizeRequirementList(
      job.responsibilities,
    ),
  experienceLevel:
    normalizeText(job.experienceLevel),
  employmentType:
    normalizeText(job.employmentType),
  workMode:
    normalizeText(job.workMode),
});

const buildResumeData = (resume = {}) => {
  if (typeof resume === 'string') {
    return {
      text: truncateText(
        normalizeText(resume),
        MAX_RESUME_LENGTH,
      ),
    };
  }

  return {
    text: truncateText(
      normalizeText(resume.text),
      MAX_RESUME_LENGTH,
    ),
    skills: normalizeStringArray(
      resume.skills,
      MAX_SKILLS,
    ),
    experience: truncateText(
      normalizeText(resume.experience),
      12000,
    ),
    education: truncateText(
      normalizeText(resume.education),
      8000,
    ),
    certifications: normalizeStringArray(
      resume.certifications,
      MAX_SKILLS,
    ),
  };
};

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

const normalizeResult = (result) => {
  const matchedSkills =
    normalizeStringArray(
      result?.matchedSkills,
      MAX_SKILLS,
    );

  const missingSkills =
    normalizeStringArray(
      result?.missingSkills,
      MAX_SKILLS,
    );

  const relevantExperience =
    normalizeStringArray(
      result?.relevantExperience,
      20,
    );

  const strengths =
    normalizeStringArray(
      result?.strengths,
      20,
    );

  const gaps =
    normalizeStringArray(
      result?.gaps,
      20,
    );

  const score = clampNumber(
    result?.score,
    0,
    100,
  );

  const confidence = clampNumber(
    result?.confidence,
    0,
    100,
  );

  const recommendation =
    normalizeText(
      result?.recommendation,
    );

  return {
    score,
    confidence,
    matchedSkills,
    missingSkills,
    relevantExperience,
    strengths,
    gaps,
    evidence:
      normalizeEvidence(
        result?.evidence,
      ),
    recommendation:
      truncateText(
        recommendation,
        3000,
      ),
  };
};

const validateInput = ({
  resume,
  job,
}) => {
  const resumeData =
    buildResumeData(resume);

  const jobData =
    buildJobData(job);

  if (!resumeData.text) {
    const error = new Error(
      'Resume content is required for AI screening.',
    );

    error.statusCode = 400;
    error.code = 'RESUME_CONTENT_REQUIRED';

    throw error;
  }

  if (
    !jobData.title &&
    !jobData.description &&
    jobData.skills.length === 0 &&
    jobData.requirements.length === 0
  ) {
    const error = new Error(
      'Sufficient job information is required for AI screening.',
    );

    error.statusCode = 400;
    error.code = 'JOB_INFORMATION_REQUIRED';

    throw error;
  }

  return {
    resumeData,
    jobData,
  };
};

const screenResume = async ({
  resume,
  job,
}) => {
  const {
    resumeData,
    jobData,
  } = validateInput({
    resume,
    job,
  });

  const result =
    await openaiService.generateJson({
      systemPrompt:
        SYSTEM_PROMPTS.RESUME_SCREENING,

      instructions: `
Analyze the supplied resume against the supplied job.

Return ONLY a JSON object with this exact structure:

{
  "score": number,
  "confidence": number,
  "matchedSkills": string[],
  "missingSkills": string[],
  "relevantExperience": string[],
  "strengths": string[],
  "gaps": string[],
  "evidence": [
    {
      "requirement": string,
      "evidence": string
    }
  ],
  "recommendation": string
}

Rules:

1. score must be between 0 and 100.
2. confidence must be between 0 and 100.
3. matchedSkills must contain only skills supported by
   the supplied resume.
4. missingSkills must contain job-relevant skills that
   are explicitly required or strongly indicated by the
   supplied job data but are not supported by the resume.
5. relevantExperience must contain evidence from the
   supplied resume.
6. strengths and gaps must be job-related.
7. Every evidence item must connect a job requirement to
   evidence from the resume.
8. Do not invent education, experience, certifications,
   skills, employment history, or achievements.
9. Do not use protected personal characteristics.
10. Do not make a final hiring decision.
11. The recommendation must describe the screening result,
    not instruct an employer to hire or reject the person.
12. Do not include markdown or code fences.
      `.trim(),

      data: {
        job: jobData,
        resume: resumeData,
      },
    });

  return normalizeResult(result);
};

const screenResumeText = async ({
  resumeText,
  job,
}) =>
  screenResume({
    resume: {
      text: resumeText,
    },
    job,
  });

export default {
  screenResume,
  screenResumeText,
};