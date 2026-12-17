import nodemailer from 'nodemailer';
import env from './env.js';

const createTransporter = () => {
  const { host, user, password, port } = env.email;

  if (env.nodeEnv === 'test') {
    return nodemailer.createTransport({ jsonTransport: true });
  }

  if (!host || !user || !password) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass: password,
    },
  });
};

const transporter = createTransporter();
const configurationError = () =>
  new Error('Email SMTP is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS (or their EMAIL_ equivalents).');

export const client = {
  sendMail(message) {
    if (!transporter) {
      return Promise.reject(configurationError());
    }
    return transporter.sendMail(message);
  },
  verify() {
    if (!transporter) {
      return Promise.reject(configurationError());
    }
    return transporter.verify();
  },
};

export default {
  client,
};
