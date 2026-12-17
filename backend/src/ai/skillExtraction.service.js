import openaiService from './openai.service.js';

import {
  SYSTEM_PROMPTS,
} from './aiPrompt.js';

import {
  normalizeStringArray,
  normalizeText,
  truncateText,
} from './ai.utils.js';

const MAX_INPUT_LENGTH = 40000;
const MAX_SKILLS = 100;
const MAX_CATEGORIES = 20;

const SKILL_CATEGORIES = Object.freeze([
  'technical',
  'programming',
  'framework',
  'library',
  'database',
  'cloud',
  'devops',
  'security',
  'data',
  'design',
  'soft',
  'management',
  'domain',
  'tool',
  'language',
  'other',
]);

const normalizeCategory = (value) => {
  const category =
    normalizeText(value)
      .toLowerCase();

  return SKILL_CATEGORIES.includes(
    category,
  )
    ? category
    : 'other';
};

const normalizeSkill = (skill) => {
  if (
    !skill ||
    typeof skill !== 'object'
  ) {
    return null;
  }

  const name = truncateText(
    normalizeText(skill.name),
    200,
  );

  if (!name) {
    return null;
  }

  return {
    name,
    category:
      normalizeCategory(
        skill.category,
      ),
    evidence:
      truncateText(
        normalizeText(
          skill.evidence,
        ),
        1000,
      ),
    confidence:
      Math.min(
        Math.max(
          Number(skill.confidence) || 0,
          0,
        ),
        100,
      ),
  };
};

const normalizeSkills = (
  skills,
) => {
  if (!Array.isArray(skills)) {
    return [];
  }

  const seen = new Set();
  const normalized = [];

  for (const skill of skills) {
    const normalizedSkill =
      normalizeSkill(skill);

    if (!normalizedSkill) {
      continue;
    }

    const key =
      normalizedSkill.name
        .toLowerCase();

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    normalized.push(
      normalizedSkill,
    );

    if (
      normalized.length >=
      MAX_SKILLS
    ) {
      break;
    }
  }

  return normalized;
};

const normalizeResult = (
  result,
) => {
  const skills =
    normalizeSkills(
      result?.skills,
    );

  const categories =
    normalizeStringArray(
      result?.categories,
      MAX_CATEGORIES,
    );

  return {
    skills,
    categories,
    summary:
      truncateText(
        normalizeText(
          result?.summary,
        ),
        3000,
      ),
  };
};

const validateText = (
  text,
) => {
  const normalized =
    normalizeText(text);

  if (!normalized) {
    const error = new Error(
      'Text is required for skill extraction.',
    );

    error.statusCode = 400;
    error.code =
      'SKILL_EXTRACTION_TEXT_REQUIRED';

    throw error;
  }

  return truncateText(
    normalized,
    MAX_INPUT_LENGTH,
  );
};

const extractSkills = async ({
  text,
  sourceType = 'professional_text',
}) => {
  const normalizedText =
    validateText(text);

  const normalizedSourceType =
    truncateText(
      normalizeText(sourceType),
      100,
    ) || 'professional_text';

  const result =
    await openaiService.generateJson({
      systemPrompt:
        SYSTEM_PROMPTS.SKILL_EXTRACTION,

      instructions: `
Extract professional skills from the supplied text.

Return ONLY a JSON object using this structure:

{
  "skills": [
    {
      "name": "string",
      "category": "technical",
      "evidence": "string",
      "confidence": number
    }
  ],
  "categories": ["string"],
  "summary": "string"
}

Allowed categories:

technical
programming
framework
library
database
cloud
devops
security
data
design
soft
management
domain
tool
language
other

Rules:

1. Extract only skills explicitly supported by the text.
2. Do not invent skills.
3. Normalize obvious spelling and capitalization
   differences where the intended skill is clear.
4. Do not treat a company, school, job title, person,
   location, or organization as a skill.
5. Do not infer a skill solely from a job title.
6. evidence must be supported by the supplied text.
7. confidence must be between 0 and 100.
8. Do not extract protected personal characteristics.
9. Do not include sensitive personal information.
10. Avoid duplicate skills.
11. Return valid JSON only.

Source type:
${normalizedSourceType}
      `.trim(),

      data: {
        sourceType:
          normalizedSourceType,
        text: normalizedText,
      },
    });

  return normalizeResult(result);
};

const extractResumeSkills = async (
  resumeText,
) =>
  extractSkills({
    text: resumeText,
    sourceType: 'resume',
  });

const extractJobSkills = async (
  jobText,
) =>
  extractSkills({
    text: jobText,
    sourceType: 'job_description',
  });

export default {
  extractSkills,
  extractResumeSkills,
  extractJobSkills,
};