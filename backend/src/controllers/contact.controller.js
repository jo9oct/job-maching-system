import env from '../config/env.js';
import { sendEmail } from '../providers/email.provider.js';

const sendContactMessage = async (req, res) => {
  const { name, email, subject, message } = req.body;

  if (
    env.nodeEnv !== 'test' &&
    (!env.email.host || !env.email.user || !env.email.password)
  ) {
    return res.status(503).json({
      success: false,
      message: 'Contact email delivery is not configured.',
    });
  }

  await sendEmail({
    to: env.contact.email,
    replyTo: email,
    subject: `GoldHire Contact: ${subject}`,
    text: [
      `Name: ${name}`,
      `Email: ${email}`,
      `Subject: ${subject}`,
      '',
      message,
    ].join('\n'),
  });

  return res.status(200).json({
    success: true,
    message: 'Your message was sent to GoldHire support.',
  });
};

export default {
  sendContactMessage,
};
