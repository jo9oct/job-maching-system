import { client as defaultTransporter } from '../config/mailtrap.config.js';
import env from '../config/env.js';
import logger from '../utils/logger.js';

export const sendEmail = async ({
  to,
  subject,
  text,
  html,
  from,
  replyTo,
}) => {
  if (process.env.NODE_ENV === 'test') {
    return {
      messageId: 'test-email-job-id',
      accepted: [to],
      rejected: [],
    };
  }

  const fromAddress =
    from ||
    env.email?.from ||
    process.env.EMAIL_FROM ||
    process.env.EMAIL_USER ||
    process.env.SMTP_USER;

  if (!fromAddress) {
    throw new Error('Set EMAIL_FROM or SMTP_USER to configure the sender address.');
  }

  const mailOptions = {
    from: fromAddress,
    to,
    subject,
    ...(text && { text }),
    ...(html && { html }),
    ...(replyTo && { replyTo }),
  };

  try {
    const info = await defaultTransporter.sendMail(mailOptions);
    logger.info('Email sent successfully', {
      to,
      subject,
      messageId: info.messageId,
    });
    return info;
  } catch (error) {
    logger.error('Email delivery failed', {
      to,
      subject,
      error: error.message,
    });
    throw error;
  }
};

export const verifyConnection = async () => {
  if (process.env.NODE_ENV === 'test') {
    return true;
  }
  try {
    await defaultTransporter.verify();
    return true;
  } catch (error) {
    return false;
  }
};

export default {
  sendEmail,
  verifyConnection,
};
