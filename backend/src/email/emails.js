import { client } from '../config/mailtrap.config.js';
import {
  VERIFICATION_EMAIL_REQUEST_TEMPLATE,
  WELCOME_EMAIL_REQUEST_TEMPLATE,
  PASSWORD_RESET_REQUEST_TEMPLATE,
  PASSWORD_RESET_SUCCESS_REQUEST_TEMPLATE,
} from './emailTemplates.js';

const getFromAddress = () => {
  const fromAddress = process.env.EMAIL_FROM || process.env.EMAIL_USER || process.env.SMTP_USER;
  if (!fromAddress) {
    throw new Error('Set EMAIL_FROM or SMTP_USER to configure the sender address.');
  }
  return fromAddress;
};

const requireRecipient = (email) => {
  if (!email) {
    throw new Error('A recipient email address is required.');
  }
};

export const sendVerificationEmail = async (
  email,
  verificationToken,
  explore_link,
  FullName,
  Support_Email,
  year
) => {
  if (process.env.NODE_ENV === 'test') {
    return { messageId: 'test-verification-id' };
  }
  requireRecipient(email);
  return client.sendMail({
    from: getFromAddress(),
    to: email,
    subject: 'Verify your account',
    html: VERIFICATION_EMAIL_REQUEST_TEMPLATE
      .replace(/{{logo_url}}/g, process.env.EMAIL_LOGO_URL || '')
      .replace(/{{first_name}}/g, FullName || 'User')
      .replace(/{{verification_code}}/g, verificationToken)
      .replace(/{{verification_link}}/g, explore_link || '#')
      .replace(/{{support_email}}/g, Support_Email || 'support@example.com')
      .replace(/{{year}}/g, String(year || new Date().getFullYear())),
    category: 'Email Verification',
  });
};

export const sendWelcomeEmail = async (
  email,
  name,
  logo,
  explore_link,
  support_email,
  year
) => {
  if (process.env.NODE_ENV === 'test') {
    return { messageId: 'test-welcome-id' };
  }
  requireRecipient(email);
  return client.sendMail({
    from: getFromAddress(),
    to: email,
    subject: 'Welcome to GoldHire',
    html: WELCOME_EMAIL_REQUEST_TEMPLATE
      .replace(/{{logo_url}}/g, logo || process.env.EMAIL_LOGO_URL || '')
      .replace(/{{first_name}}/g, name || 'User')
      .replace(/{{explore_link}}/g, explore_link || '#')
      .replace(/{{support_email}}/g, support_email || 'support@example.com')
      .replace(/{{year}}/g, String(year || new Date().getFullYear())),
    category: 'Welcome Email',
  });
};

export const sendPasswordResetEmail = async (
  email,
  resetLink,
  name,
  logo,
  support_email,
  year
) => {
  if (process.env.NODE_ENV === 'test') {
    return { messageId: 'test-reset-id' };
  }
  requireRecipient(email);
  return client.sendMail({
    from: getFromAddress(),
    to: email,
    subject: 'Password Reset Request',
    html: PASSWORD_RESET_REQUEST_TEMPLATE
      .replace(/{{logo_url}}/g, logo || process.env.EMAIL_LOGO_URL || '')
      .replace(/{{first_name}}/g, name || 'User')
      .replace(/{{reset_link}}/g, resetLink || '#')
      .replace(/{{support_email}}/g, support_email || 'support@example.com')
      .replace(/{{year}}/g, String(year || new Date().getFullYear())),
    category: 'Password Reset',
  });
};

export const sendResetSuccessEmail = async (
  email,
  logo,
  name,
  login_link,
  support_email,
  year
) => {
  if (process.env.NODE_ENV === 'test') {
    return { messageId: 'test-success-id' };
  }
  requireRecipient(email);
  return client.sendMail({
    from: getFromAddress(),
    to: email,
    subject: 'Password Reset Successful',
    html: PASSWORD_RESET_SUCCESS_REQUEST_TEMPLATE
      .replace(/{{logo_url}}/g, logo || process.env.EMAIL_LOGO_URL || '')
      .replace(/{{first_name}}/g, name || 'User')
      .replace(/{{login_link}}/g, login_link || '#')
      .replace(/{{support_email}}/g, support_email || 'support@example.com')
      .replace(/{{year}}/g, String(year || new Date().getFullYear())),
    category: 'Password Reset Success',
  });
};

export default {
  sendVerificationEmail,
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendResetSuccessEmail,
};
