import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockFeedbackRepository = {
  create: jest.fn(),
  findById: jest.fn(),
  findBySubmitter: jest.fn(),
  findAll: jest.fn(),
  updateById: jest.fn(),
};

jest.unstable_mockModule('../../../src/repositories/feedback.repository.js', () => ({
  default: mockFeedbackRepository,
}));

const { default: feedbackService } = await import('../../../src/services/feedback.service.js');

describe('Feedback service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('stores visitor name and optional email without a submitter account', async () => {
    mockFeedbackRepository.create.mockResolvedValue({ _id: 'feedback-guest' });

    await feedbackService.submitFeedback(null, {
      name: 'Jamie Example',
      email: 'jamie@example.com',
      category: 'feature_suggestion',
      subject: 'Add job alerts',
      message: 'Please add saved search alerts.',
    });

    expect(mockFeedbackRepository.create).toHaveBeenCalledWith({
      submitterId: null,
      submitterName: 'Jamie Example',
      contactEmail: 'jamie@example.com',
      category: 'feature_suggestion',
      subject: 'Add job alerts',
      message: 'Please add saved search alerts.',
      status: 'pending',
    });
  });

  test('uses the authenticated account identity for submitted feedback', async () => {
    const user = {
      _id: 'user-1',
      firstName: 'Jamie',
      lastName: 'Example',
      email: 'account@example.com',
    };
    mockFeedbackRepository.create.mockResolvedValue({ _id: 'feedback-user' });

    await feedbackService.submitFeedback(user, {
      name: 'Untrusted name',
      email: 'untrusted@example.com',
      category: 'bug_report',
      subject: 'Bug report',
      message: 'The application form failed.',
    });

    expect(mockFeedbackRepository.create).toHaveBeenCalledWith(expect.objectContaining({
      submitterId: user._id,
      submitterName: 'Jamie Example',
      contactEmail: 'account@example.com',
    }));
  });

  test('queries only the requested submitter and passes pagination', async () => {
    mockFeedbackRepository.findBySubmitter.mockResolvedValue({ items: [], total: 0 });

    const result = await feedbackService.listMine('user-1', { page: 2, limit: 10 });

    expect(mockFeedbackRepository.findBySubmitter).toHaveBeenCalledWith('user-1', {
      page: 2,
      limit: 10,
      skip: 10,
    });
    expect(result.meta.page).toBe(2);
  });

  test('records the administrator and timestamps when status and response change', async () => {
    mockFeedbackRepository.findById.mockResolvedValue({ _id: 'feedback-1' });
    mockFeedbackRepository.updateById.mockResolvedValue({ _id: 'feedback-1', status: 'resolved' });

    await feedbackService.updateAsAdmin('feedback-1', {
      status: 'resolved',
      adminResponse: 'This has been fixed.',
    }, 'admin-1');

    expect(mockFeedbackRepository.updateById).toHaveBeenCalledWith(
      'feedback-1',
      expect.objectContaining({
        status: 'resolved',
        statusUpdatedBy: 'admin-1',
        adminResponse: 'This has been fixed.',
        respondedBy: 'admin-1',
      }),
    );
    const update = mockFeedbackRepository.updateById.mock.calls[0][1];
    expect(update.statusUpdatedAt).toBeInstanceOf(Date);
    expect(update.respondedAt).toBeInstanceOf(Date);
  });
});
