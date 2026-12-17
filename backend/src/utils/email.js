export const normalizeEmail = (email) => {
  if (typeof email !== 'string') {
    return '';
  }

  return email.trim().toLowerCase();
};

export const maskEmail = (email) => {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail.includes('@')) {
    return '';
  }

  const [localPart, domain] = normalizedEmail.split('@');

  if (!localPart || !domain) {
    return '';
  }

  if (localPart.length <= 2) {
    return `${localPart[0] || '*'}*@${domain}`;
  }

  return `${localPart[0]}${'*'.repeat(
    Math.max(localPart.length - 2, 1),
  )}${localPart[localPart.length - 1]}@${domain}`;
};

export default {
  normalizeEmail,
  maskEmail,
};