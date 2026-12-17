import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const createTransporter = () => {
  const host = process.env.EMAIL_HOST || process.env.SMTP_HOST;
  const user = process.env.EMAIL_USER || process.env.SMTP_USER;
  const pass = process.env.EMAIL_PASSWORD || process.env.SMTP_PASS;

  if (process.env.NODE_ENV === 'test') {
    return nodemailer.createTransport({ jsonTransport: true });
  }

  if (!host || !user || !pass) {
    return null;
  }

  const port = Number(process.env.EMAIL_PORT || process.env.SMTP_PORT) || 587;
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass,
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
