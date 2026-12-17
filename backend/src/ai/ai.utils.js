const MAX_STRING_LENGTH = 50000;

export const truncateText = (
  value,
  maxLength = MAX_STRING_LENGTH,
) => {
  if (typeof value !== 'string') {
    return '';
  }

  if (value.length <= maxLength) {
    return value;
  }

  return value.slice(0, maxLength);
};

export const normalizeText = (value) => {
  if (typeof value !== 'string') {
    return '';
  }

  return value
    .replace(/\u0000/g, '')
    .replace(/\s+/g, ' ')
    .trim();
};

export const extractJson = (value) => {
  const normalized = normalizeText(value);

  if (!normalized) {
    return null;
  }

  try {
    return JSON.parse(normalized);
  } catch {
    // Continue with fenced JSON extraction.
  }

  const fencedMatch = normalized.match(
    /```(?:json)?\s*([\s\S]*?)\s*```/i,
  );

  if (fencedMatch?.[1]) {
    try {
      return JSON.parse(fencedMatch[1]);
    } catch {
      return null;
    }
  }

  const firstBrace = normalized.indexOf('{');
  const lastBrace = normalized.lastIndexOf('}');

  if (
    firstBrace !== -1 &&
    lastBrace > firstBrace
  ) {
    try {
      return JSON.parse(
        normalized.slice(
          firstBrace,
          lastBrace + 1,
        ),
      );
    } catch {
      return null;
    }
  }

  const firstBracket = normalized.indexOf('[');
  const lastBracket = normalized.lastIndexOf(']');

  if (
    firstBracket !== -1 &&
    lastBracket > firstBracket
  ) {
    try {
      return JSON.parse(
        normalized.slice(
          firstBracket,
          lastBracket + 1,
        ),
      );
    } catch {
      return null;
    }
  }

  return null;
};

export const normalizeStringArray = (
  value,
  maxItems = 100,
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
      item.trim().slice(0, 1000),
    )
    .slice(0, maxItems);
};

export const clampNumber = (
  value,
  min,
  max,
) => {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return min;
  }

  return Math.min(
    Math.max(number, min),
    max,
  );
};

export const safeJsonStringify = (
  value,
  fallback = '{}',
) => {
  try {
    return JSON.stringify(value);
  } catch {
    return fallback;
  }
};

export const removeSensitiveFields = (
  value,
) => {
  if (
    !value ||
    typeof value !== 'object'
  ) {
    return value;
  }

  const sensitiveKeys = new Set([
    'password',
    'passwordHash',
    'token',
    'accessToken',
    'refreshToken',
    'authorization',
    'cookie',
    'secret',
    'apiKey',
    'clientSecret',
  ]);

  if (Array.isArray(value)) {
    return value.map(removeSensitiveFields);
  }

  return Object.fromEntries(
    Object.entries(value).map(
      ([key, nestedValue]) => [
        key,
        sensitiveKeys.has(
          key.toLowerCase(),
        )
          ? '[REDACTED]'
          : removeSensitiveFields(
              nestedValue,
            ),
      ],
    ),
  );
};

export default {
  truncateText,
  normalizeText,
  extractJson,
  normalizeStringArray,
  clampNumber,
  safeJsonStringify,
  removeSensitiveFields,
};
