/**
 * Central API Client Facade
 *
 * Auth, User & Job operations are wired directly to the live backend REST endpoints via authApi, userApi, and jobApi.
 * Non-auth operations continue to use the mockApi service layer.
 */

import { mockApi } from "./mockApi";
import { authApi, authClient, backendRoleToFrontend, frontendRoleToBackend } from "./authApi";
import { userApi } from "./userApi";
import { jobApi, backendJobToFrontend } from "./jobApi";
import {
  applicationApi,
  backendApplicationToFrontend,
  mapBackendStatusToFrontend,
  mapFrontendStatusToBackend,
} from "./applicationApi";
import { recommendationApi } from "./recommendationApi";
import { paymentApi } from "./paymentApi";
import { subscriptionApi } from "./subscriptionApi";
import { messageApi } from "./messageApi";
import { connectionApi } from "./connectionApi";
import { postApi, backendPostToFrontend } from "./postApi";
import { notificationApi, backendNotificationToFrontend } from "./notificationApi";
import { mediaApi, backendMediaToFrontend } from "./mediaApi";
import { advertisementApi, backendAdToFrontend } from "./advertisementApi";
import { reportApi, backendReportToFrontend } from "./reportApi";
import { adminApi } from "./adminApi";
import { auditLogApi, backendAuditLogToFrontend } from "./auditLogApi";
export type { AuditLogItem } from "./auditLogApi";
import { contactApi } from "./contactApi";
import { feedbackApi } from "./feedbackApi";

export {
  mockApi,
  authApi,
  userApi,
  jobApi,
  applicationApi,
  recommendationApi,
  paymentApi,
  subscriptionApi,
  messageApi,
  connectionApi,
  postApi,
  notificationApi,
  mediaApi,
  advertisementApi,
  reportApi,
  adminApi,
  auditLogApi,
  contactApi,
  feedbackApi,
  backendPostToFrontend,
  backendNotificationToFrontend,
  backendMediaToFrontend,
  backendAdToFrontend,
  backendReportToFrontend,
  backendAuditLogToFrontend,
  authClient,
  backendRoleToFrontend,
  frontendRoleToBackend,
  backendJobToFrontend,
  backendApplicationToFrontend,
  mapBackendStatusToFrontend,
  mapFrontendStatusToBackend,
};

export default {
  ...mockApi,
  auth: authApi,
  users: userApi,
  jobs: jobApi,
  applications: applicationApi,
  recommendations: recommendationApi,
  payments: paymentApi,
  subscriptions: subscriptionApi,
  messages: messageApi,
  connections: connectionApi,
  posts: postApi,
  notifications: notificationApi,
  media: mediaApi,
  advertisements: advertisementApi,
  reports: reportApi,
  admin: adminApi,
  auditLogs: auditLogApi,
  contact: contactApi,
  feedback: feedbackApi,
};
