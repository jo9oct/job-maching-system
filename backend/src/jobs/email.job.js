import emailProvider from '../providers/email.provider.js';
import logger from '../utils/logger.js';

const processEmailJob = async (job = {}) => {
  const {
    to,
    subject,
    text,
    html,
  } = job;

  if (!to || !subject) {
    throw new Error(
      'Email job requires a recipient and subject.',
    );
  }

  try {
    const result = await emailProvider.sendEmail({
      to,
      subject,
      text,
      html,
    });

    logger.info('Email job completed.', {
      to,
      subject,
    });

    return result;
  } catch (error) {
    logger.error('Email job failed.', {
      to,
      subject,
      error: error.message,
    });

    throw error;
  }
};

export {
  processEmailJob,
};