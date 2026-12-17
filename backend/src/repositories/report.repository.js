import mongoose from 'mongoose';
import Report from '../models/Report.js';
import Job from '../models/Job.js';
import Post from '../models/Post.js';
import User from '../models/User.js';
import EmployerProfile from '../models/EmployerProfile.js';

const REPORTER_POPULATE_FIELDS = 'firstName lastName email profilePicture avatar role';
const REVIEWER_POPULATE_FIELDS = 'firstName lastName email';

const create = async (data) => {
  const payload = { ...data };
  if (payload.reporter && !payload.reporterId) {
    payload.reporterId = payload.reporter;
  }
  if (payload.reporterId && !payload.reporter) {
    payload.reporter = payload.reporterId;
  }
  return Report.create(payload);
};

const existsForReporterAndTarget = async ({
  reporterId,
  targetType,
  targetId,
}) =>
  Report.exists({
    targetId,
    $and: [
      { $or: [{ reporterId }, { reporter: reporterId }] },
      { $or: [{ targetType }, { type: targetType }] },
    ],
  });

const findById = async (id) => {
  return Report.findById(id)
    .populate('reporter', REPORTER_POPULATE_FIELDS)
    .populate('reporterId', REPORTER_POPULATE_FIELDS)
    .populate('reviewedBy', REVIEWER_POPULATE_FIELDS)
    .lean();
};

const findByIdDocument = async (id) => {
  return Report.findById(id);
};

const updateById = async (id, update) => {
  return Report.findByIdAndUpdate(
    id,
    { $set: update },
    {
      new: true,
      runValidators: true,
    },
  )
    .populate('reporter', REPORTER_POPULATE_FIELDS)
    .populate('reporterId', REPORTER_POPULATE_FIELDS)
    .populate('reviewedBy', REVIEWER_POPULATE_FIELDS)
    .lean();
};

const deleteById = async (id) => {
  return Report.findByIdAndDelete(id).lean();
};

const findByReporter = async (
  reporterId,
  {
    page = 1,
    limit = 20,
    status,
    targetType,
    type,
    priority,
    skip: customSkip,
  } = {},
) => {
  const filter = {
    $or: [
      { reporter: reporterId },
      { reporterId: reporterId },
    ],
  };

  if (status) {
    filter.status = status;
  }

  const kind = targetType || type;
  if (kind) {
    filter.$and = [
      { $or: [{ targetType: kind }, { type: kind }] },
    ];
  }

  if (priority) {
    filter.priority = priority;
  }

  const skip = customSkip !== undefined ? customSkip : (page - 1) * limit;

  const [items, total] = await Promise.all([
    Report.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('reviewedBy', REVIEWER_POPULATE_FIELDS)
      .lean(),
    Report.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page,
    limit,
  };
};

const findAll = async (
  {
    page = 1,
    limit = 20,
    status,
    targetType,
    type,
    priority,
    skip: customSkip,
  } = {},
) => {
  const filter = {};

  if (status) {
    filter.status = status;
  }

  const kind = targetType || type;
  if (kind) {
    filter.$or = [{ targetType: kind }, { type: kind }];
  }

  if (priority) {
    filter.priority = priority;
  }

  const skip = customSkip !== undefined ? customSkip : (page - 1) * limit;

  const [items, total] = await Promise.all([
    Report.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('reporter', REPORTER_POPULATE_FIELDS)
      .populate('reporterId', REPORTER_POPULATE_FIELDS)
      .populate('reviewedBy', REVIEWER_POPULATE_FIELDS)
      .lean(),
    Report.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page,
    limit,
  };
};

const findCases = async ({
  page = 1,
  limit = 20,
  targetType,
  reason,
  minReports,
  maxReports,
  status,
  skip: customSkip,
} = {}) => {
  const skip = customSkip !== undefined ? customSkip : (page - 1) * limit;
  const pipeline = [
    {
      $addFields: {
        _canonicalTargetType: { $ifNull: ['$targetType', '$type'] },
      },
    },
  ];

  if (targetType) {
    pipeline.push({ $match: { _canonicalTargetType: targetType } });
  }

  pipeline.push(
    {
      $group: {
        _id: {
          targetType: '$_canonicalTargetType',
          targetId: '$targetId',
        },
        uniqueReporterIds: {
          $addToSet: { $ifNull: ['$reporterId', '$reporter'] },
        },
        urgentReportCount: {
          $sum: { $cond: [{ $eq: ['$urgentSafety', true] }, 1, 0] },
        },
        reasons: { $addToSet: '$reason' },
        totalReportCount: { $sum: 1 },
        firstReportedAt: { $min: '$createdAt' },
        lastReportedAt: { $max: '$createdAt' },
        pendingCount: {
          $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] },
        },
        underReviewCount: {
          $sum: {
            $cond: [{ $in: ['$status', ['investigating', 'reviewing']] }, 1, 0],
          },
        },
        resolvedCount: {
          $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] },
        },
        dismissedCount: {
          $sum: { $cond: [{ $in: ['$status', ['rejected', 'dismissed']] }, 1, 0] },
        },
      },
    },
    {
      $addFields: {
        reportCount: { $size: '$uniqueReporterIds' },
        isUrgent: { $gt: ['$urgentReportCount', 0] },
      },
    },
    {
      $addFields: {
        caseStatus: {
          $switch: {
            branches: [
              {
                case: { $gt: ['$underReviewCount', 0] },
                then: 'under_review',
              },
              {
                case: { $gt: ['$pendingCount', 0] },
                then: 'pending',
              },
              {
                case: { $eq: ['$resolvedCount', '$totalReportCount'] },
                then: 'resolved',
              },
              {
                case: { $eq: ['$dismissedCount', '$totalReportCount'] },
                then: 'dismissed',
              },
            ],
            default: 'mixed',
          },
        },
      },
    },
  );

  const visibilityThreshold = Math.max(3, Number(minReports) || 3);
  pipeline.push({
    $match: {
      $or: [
        { reportCount: { $gte: visibilityThreshold } },
        { isUrgent: true },
      ],
    },
  });

  if (reason) {
    const escapedReason = reason.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    pipeline.push({
      $match: { reasons: { $regex: escapedReason, $options: 'i' } },
    });
  }
  if (status) {
    pipeline.push({ $match: { caseStatus: status } });
  }
  if (maxReports !== undefined) {
    pipeline.push({ $match: { reportCount: { $lte: Number(maxReports) } } });
  }

  pipeline.push({
    $facet: {
      items: [
        { $sort: { isUrgent: -1, reportCount: -1, lastReportedAt: -1, '_id.targetId': 1 } },
        { $skip: skip },
        { $limit: limit },
        {
          $lookup: {
            from: Job.collection.name,
            localField: '_id.targetId',
            foreignField: '_id',
            as: '_job',
          },
        },
        {
          $lookup: {
            from: Post.collection.name,
            localField: '_id.targetId',
            foreignField: '_id',
            as: '_post',
          },
        },
        {
          $lookup: {
            from: Post.collection.name,
            let: { commentId: '$_id.targetId' },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $in: ['$$commentId', { $ifNull: ['$comments._id', []] }],
                  },
                },
              },
              {
                $project: {
                  comments: {
                    $filter: {
                      input: { $ifNull: ['$comments', []] },
                      as: 'comment',
                      cond: { $eq: ['$$comment._id', '$$commentId'] },
                    },
                  },
                },
              },
              { $limit: 1 },
            ],
            as: '_commentPost',
          },
        },
        {
          $addFields: {
            _job: { $arrayElemAt: ['$_job', 0] },
            _post: { $arrayElemAt: ['$_post', 0] },
            _commentPost: { $arrayElemAt: ['$_commentPost', 0] },
            _comment: { $arrayElemAt: ['$_commentPost.comments', 0] },
          },
        },
        {
          $lookup: {
            from: EmployerProfile.collection.name,
            let: {
              profileId: {
                $ifNull: ['$_job.employerProfileId', '$_job.employerProfile'],
              },
            },
            pipeline: [
              { $match: { $expr: { $eq: ['$_id', '$$profileId'] } } },
              { $project: { companyName: 1 } },
            ],
            as: '_employerProfile',
          },
        },
        {
          $addFields: {
            _employerProfile: { $arrayElemAt: ['$_employerProfile', 0] },
            ownerId: {
              $cond: [
                { $eq: ['$_id.targetType', 'job'] },
                { $ifNull: ['$_job.employerId', '$_job.employer'] },
                {
                  $cond: [
                    { $eq: ['$_id.targetType', 'post'] },
                    { $ifNull: ['$_post.authorId', '$_post.author'] },
                    {
                      $cond: [
                        { $eq: ['$_id.targetType', 'comment'] },
                        { $ifNull: ['$_comment.userId', '$_comment.user'] },
                        {
                          $cond: [
                            { $eq: ['$_id.targetType', 'user'] },
                            '$_id.targetId',
                            null,
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
        },
        {
          $lookup: {
            from: User.collection.name,
            localField: 'ownerId',
            foreignField: '_id',
            pipeline: [
              { $project: { firstName: 1, lastName: 1, email: 1, role: 1 } },
            ],
            as: 'owner',
          },
        },
        {
          $addFields: {
            owner: { $arrayElemAt: ['$owner', 0] },
            targetTitle: {
              $cond: [
                { $eq: ['$_id.targetType', 'job'] },
                { $ifNull: ['$_job.title', 'Removed job listing'] },
                {
                  $cond: [
                    { $eq: ['$_id.targetType', 'post'] },
                    {
                      $substrCP: [
                        { $ifNull: ['$_post.content', 'Removed post'] },
                        0,
                        160,
                      ],
                    },
                    {
                      $cond: [
                        { $eq: ['$_id.targetType', 'comment'] },
                        {
                          $substrCP: [
                            { $ifNull: ['$_comment.content', 'Removed comment'] },
                            0,
                            160,
                          ],
                        },
                        { $concat: ['$_id.targetType', ' report'] },
                      ],
                    },
                  ],
                },
              ],
            },
            companyName: '$_employerProfile.companyName',
          },
        },
        {
          $project: {
            _id: 0,
            targetType: '$_id.targetType',
            targetId: '$_id.targetId',
            targetTitle: 1,
            companyName: 1,
            owner: 1,
            reportCount: 1,
            isUrgent: 1,
            reasons: 1,
            caseStatus: 1,
            firstReportedAt: 1,
            lastReportedAt: 1,
          },
        },
      ],
      total: [{ $count: 'total' }],
    },
  });

  const [result = { items: [], total: [] }] = await Report.aggregate(pipeline);
  return {
    items: result.items,
    total: result.total[0]?.total || 0,
    page,
    limit,
  };
};

const findCommentTarget = async (targetId) => {
  const post = await Post.findOne({ 'comments._id': targetId })
    .select('content comments')
    .populate('comments.userId', REPORTER_POPULATE_FIELDS)
    .populate('comments.user', REPORTER_POPULATE_FIELDS)
    .lean();
  const comment = post?.comments?.find((item) => item._id.toString() === targetId.toString());
  return comment
    ? {
        ...comment,
        parentPostId: post._id,
        parentPostContent: post.content,
      }
    : null;
};

const findCaseDetails = async (
  targetType,
  targetId,
  { page = 1, limit = 50, skip: customSkip } = {},
) => {
  const filter = {
    targetId,
    $or: [{ targetType }, { type: targetType }],
  };
  const aggregateFilter = {
    ...filter,
    targetId: new mongoose.Types.ObjectId(targetId),
  };
  const skip = customSkip !== undefined ? customSkip : (page - 1) * limit;

  const [reports, total, [summary] = [], target] = await Promise.all([
    Report.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate('reporter', REPORTER_POPULATE_FIELDS)
      .populate('reporterId', REPORTER_POPULATE_FIELDS)
      .populate('reviewedBy', REVIEWER_POPULATE_FIELDS)
      .lean(),
    Report.countDocuments(filter),
    Report.aggregate([
      { $match: aggregateFilter },
      {
        $group: {
          _id: null,
          uniqueReporterIds: {
            $addToSet: { $ifNull: ['$reporterId', '$reporter'] },
          },
          urgentReportCount: {
            $sum: { $cond: [{ $eq: ['$urgentSafety', true] }, 1, 0] },
          },
          pendingCount: {
            $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] },
          },
          underReviewCount: {
            $sum: {
              $cond: [{ $in: ['$status', ['investigating', 'reviewing']] }, 1, 0],
            },
          },
          resolvedCount: {
            $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] },
          },
          dismissedCount: {
            $sum: { $cond: [{ $in: ['$status', ['rejected', 'dismissed']] }, 1, 0] },
          },
          reasons: { $addToSet: '$reason' },
          totalReportCount: { $sum: 1 },
          firstReportedAt: { $min: '$createdAt' },
          lastReportedAt: { $max: '$createdAt' },
        },
      },
      {
        $addFields: {
          reportCount: { $size: '$uniqueReporterIds' },
          isUrgent: { $gt: ['$urgentReportCount', 0] },
        },
      },
      {
        $addFields: {
          caseStatus: {
            $switch: {
              branches: [
                { case: { $gt: ['$underReviewCount', 0] }, then: 'under_review' },
                { case: { $gt: ['$pendingCount', 0] }, then: 'pending' },
                { case: { $eq: ['$resolvedCount', '$totalReportCount'] }, then: 'resolved' },
                { case: { $eq: ['$dismissedCount', '$totalReportCount'] }, then: 'dismissed' },
              ],
              default: 'mixed',
            },
          },
        },
      },
    ]),
    targetType === 'job'
      ? Job.findById(targetId)
          .populate('employer', 'firstName lastName email role')
          .populate('employerProfile', 'companyName industry website')
          .lean()
      : targetType === 'post'
        ? Post.findById(targetId)
            .populate('authorId', 'firstName lastName email role')
            .populate('author', 'firstName lastName email role')
            .lean()
        : targetType === 'comment'
          ? findCommentTarget(targetId)
          : targetType === 'user'
            ? User.findById(targetId)
                  .select('firstName lastName userName email role status headline bio location profileImage avatar')
                .lean()
            : Promise.resolve(null),
  ]);

  if (total === 0) return null;

  let owner = null;
  if (targetType === 'user') {
    owner = target;
  } else if (targetType === 'job' && target) {
    owner = target.employer || await User.findById(target.employerId)
      .select('firstName lastName email role')
      .lean();
  } else if (targetType === 'post' && target) {
    owner = target.authorId || target.author || null;
  } else if (targetType === 'comment' && target) {
    owner = target.userId || target.user || null;
  }

  const reportCount = summary?.reportCount || 0;
  return {
    targetType,
    targetId,
    target,
    owner,
    reports,
    reportCount,
    isUrgent: summary?.isUrgent || false,
    caseStatus: summary?.caseStatus || 'pending',
    reasons: summary?.reasons || [],
    firstReportedAt: summary?.firstReportedAt || null,
    lastReportedAt: summary?.lastReportedAt || null,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page < Math.ceil(total / limit),
      hasPreviousPage: page > 1,
    },
  };
};

const updateCaseReports = async (targetType, targetId, update) => {
  return Report.updateMany(
    {
      targetId,
      $or: [{ targetType }, { type: targetType }],
    },
    { $set: update },
    { runValidators: true },
  );
};

const findOpenReports = async () => {
  return Report.find({
    status: {
      $in: ['pending', 'investigating', 'reviewing'],
    },
  })
    .sort({ createdAt: 1 })
    .lean();
};

export default {
  create,
  existsForReporterAndTarget,
  findById,
  findByIdDocument,
  updateById,
  deleteById,
  findByReporter,
  findAll,
  findCases,
  findCaseDetails,
  updateCaseReports,
  findOpenReports,
};
