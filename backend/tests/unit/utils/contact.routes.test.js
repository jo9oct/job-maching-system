import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';

const mockSendEmail = jest.fn();

jest.unstable_mockModule('../../../src/providers/email.provider.js', () => ({
  default: { sendEmail: mockSendEmail },
  sendEmail: mockSendEmail,
}));

const { default: app } = await import('../../../src/app.js');
const { default: env } = await import('../../../src/config/env.js');

const validMessage = {
  name: 'Jamie Example',
  email: 'jamie@example.com',
  subject: 'Help with my account',
  message: 'Please help me with my account.',
};

describe('Contact routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSendEmail.mockResolvedValue({ messageId: 'contact-test-message' });
  });

  test('sends validated public contact messages to the configured support address', async () => {
    const response = await request(app)
      .post('/api/v1/contact')
      .send(validMessage)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      message: 'Your message was sent to GoldHire support.',
    });
    expect(mockSendEmail).toHaveBeenCalledWith({
      to: env.contact.email,
      replyTo: validMessage.email,
      subject: `GoldHire Contact: ${validMessage.subject}`,
      text: [
        `Name: ${validMessage.name}`,
        `Email: ${validMessage.email}`,
        `Subject: ${validMessage.subject}`,
        '',
        validMessage.message,
      ].join('\n'),
    });
  });

  test('rejects invalid sender addresses and header injection before sending', async () => {
    await request(app)
      .post('/api/v1/contact')
      .send({ ...validMessage, email: 'not-an-email' })
      .expect(400);

    await request(app)
      .post('/api/v1/contact')
      .send({ ...validMessage, subject: 'Help\r\nBcc: other@example.com' })
      .expect(400);

    expect(mockSendEmail).not.toHaveBeenCalled();
  });

  test('returns an error when email delivery fails instead of reporting success', async () => {
    mockSendEmail.mockRejectedValue(new Error('SMTP unavailable'));

    const response = await request(app)
      .post('/api/v1/contact')
      .send(validMessage)
      .expect(500);

    expect(response.body.success).toBe(false);
  });
});
