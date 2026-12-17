import { Router } from 'express';

import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import jobRoutes from './job.routes.js';
import applicationRoutes from './application.routes.js';
import recommendationRoutes from './recommendation.routes.js';
import paymentRoutes from './payment.routes.js';
import subscriptionRoutes from './subscription.routes.js';
import messageRoutes from './message.routes.js';
import connectionRoutes from './connection.routes.js';
import postRoutes from './post.routes.js';
import notificationRoutes from './notification.routes.js';
import mediaRoutes from './media.routes.js';
import advertisementRoutes from './advertisement.routes.js';
import reportRoutes from './report.routes.js';
import adminRoutes from './admin.routes.js';
import auditLogRoutes from './auditLog.routes.js';
import platformSettingsRoutes from './platformSettings.routes.js';
import contactRoutes from './contact.routes.js';
import feedbackRoutes from './feedback.routes.js';
import healthRoutes from './health.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/jobs', jobRoutes);
router.use('/applications', applicationRoutes);
router.use('/recommendations', recommendationRoutes);
router.use('/payments', paymentRoutes);
router.use('/subscriptions', subscriptionRoutes);
router.use('/messages', messageRoutes);
router.use('/connections', connectionRoutes);
router.use('/posts', postRoutes);
router.use('/notifications', notificationRoutes);
router.use('/media', mediaRoutes);
router.use('/advertisements', advertisementRoutes);
router.use('/reports', reportRoutes);
router.use('/admin', adminRoutes);
router.use('/audit-logs', auditLogRoutes);
router.use('/platform-settings', platformSettingsRoutes);
router.use('/contact', contactRoutes);
router.use('/feedback', feedbackRoutes);
router.use('/health', healthRoutes);

export default router;