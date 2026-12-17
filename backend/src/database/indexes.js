import User from '../models/User.js';
import JobSeekerProfile from '../models/JobSeekerProfile.js';
import EmployerProfile from '../models/EmployerProfile.js';
import Job from '../models/Job.js';
import JobApplication from '../models/JobApplication.js';
import AIRecommendation from '../models/AIRecommendation.js';
import Payment from '../models/Payment.js';
import Subscription from '../models/Subscription.js';
import Message from '../models/Message.js';
import ProfileView from '../models/ProfileView.js';
import Connection from '../models/Connection.js';
import Post from '../models/Post.js';
import Notification from '../models/Notification.js';
import Advertisement from '../models/Advertisement.js';
import Report from '../models/Report.js';
import AuditLog from '../models/AuditLog.js';
import SystemSetting from '../models/SystemSetting.js';

const models = [
  User,
  JobSeekerProfile,
  EmployerProfile,
  Job,
  JobApplication,
  AIRecommendation,
  Payment,
  Subscription,
  Message,
  ProfileView,
  Connection,
  Post,
  Notification,
  Advertisement,
  Report,
  AuditLog,
  SystemSetting,
];

const createIndexes = async () => {
  for (const model of models) {
    await model.createIndexes();
  }

  return true;
};

export default createIndexes;