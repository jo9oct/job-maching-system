import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const mockReportModel = {
  aggregate: jest.fn(),
};

const mockJobModel = { collection: { name: 'jobs' } };
const mockPostModel = { collection: { name: 'posts' } };
const mockUserModel = { collection: { name: 'users' } };
const mockEmployerProfileModel = { collection: { name: 'employerprofiles' } };

jest.unstable_mockModule('../../../src/models/Report.js', () => ({
  default: mockReportModel,
}));
jest.unstable_mockModule('../../../src/models/Job.js', () => ({
  default: mockJobModel,
}));
jest.unstable_mockModule('../../../src/models/Post.js', () => ({
  default: mockPostModel,
}));
jest.unstable_mockModule('../../../src/models/User.js', () => ({
  default: mockUserModel,
}));
jest.unstable_mockModule('../../../src/models/EmployerProfile.js', () => ({
  default: mockEmployerProfileModel,
}));

const { default: reportRepository } = await import(
  '../../../src/repositories/report.repository.js'
);

describe('report case aggregation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockReportModel.aggregate.mockResolvedValue([{ items: [], total: [] }]);
  });

  test('counts distinct reporters and exposes urgent cases below the threshold', async () => {
    await reportRepository.findCases({ minReports: 1 });

    const pipeline = mockReportModel.aggregate.mock.calls[0][0];
    const groupStage = pipeline.find((stage) => stage.$group);
    expect(groupStage.$group.uniqueReporterIds).toEqual({
      $addToSet: { $ifNull: ['$reporterId', '$reporter'] },
    });

    const reportCountStage = pipeline.findIndex((stage) => stage.$addFields?.reportCount);
    const caseStatusStage = pipeline.findIndex((stage) => stage.$addFields?.caseStatus);
    expect(caseStatusStage).toBeGreaterThan(reportCountStage);
    expect(pipeline[caseStatusStage].$addFields.caseStatus.$switch.branches).toContainEqual({
      case: { $eq: ['$resolvedCount', '$totalReportCount'] },
      then: 'resolved',
    });

    const visibilityStage = pipeline.find((stage) =>
      stage.$match?.$or?.some((condition) => condition.isUrgent),
    );
    expect(visibilityStage).toEqual({
      $match: {
        $or: [
          { reportCount: { $gte: 3 } },
          { isUrgent: true },
        ],
      },
    });
  });

  test('allows an admin minimum above three without suppressing urgent reports', async () => {
    await reportRepository.findCases({ minReports: 5 });

    const pipeline = mockReportModel.aggregate.mock.calls[0][0];
    expect(pipeline).toContainEqual({
      $match: {
        $or: [
          { reportCount: { $gte: 5 } },
          { isUrgent: true },
        ],
      },
    });
  });
});
