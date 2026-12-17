export const PERMISSIONS = Object.freeze({
  USER_READ: 'user:read',
  USER_UPDATE: 'user:update',
  USER_DELETE: 'user:delete',

  JOB_CREATE: 'job:create',
  JOB_READ: 'job:read',
  JOB_UPDATE: 'job:update',
  JOB_DELETE: 'job:delete',

  APPLICATION_CREATE: 'application:create',
  APPLICATION_READ: 'application:read',
  APPLICATION_UPDATE: 'application:update',

  MESSAGE_CREATE: 'message:create',
  MESSAGE_READ: 'message:read',

  CONNECTION_CREATE: 'connection:create',
  CONNECTION_READ: 'connection:read',
  CONNECTION_UPDATE: 'connection:update',

  POST_CREATE: 'post:create',
  POST_READ: 'post:read',
  POST_UPDATE: 'post:update',
  POST_DELETE: 'post:delete',

  PAYMENT_CREATE: 'payment:create',
  PAYMENT_READ: 'payment:read',

  SUBSCRIPTION_READ: 'subscription:read',
  SUBSCRIPTION_UPDATE: 'subscription:update',

  REPORT_CREATE: 'report:create',
  REPORT_READ: 'report:read',

  ADMIN_ACCESS: 'admin:access',
  ADMIN_MANAGE_USERS: 'admin:manage_users',
  ADMIN_MANAGE_JOBS: 'admin:manage_jobs',
  ADMIN_MANAGE_REPORTS: 'admin:manage_reports',
  ADMIN_MANAGE_SETTINGS: 'admin:manage_settings',
  ADMIN_VIEW_AUDIT_LOGS: 'admin:view_audit_logs',
});

export const PERMISSION_VALUES = Object.freeze(
  Object.values(PERMISSIONS),
);

export default PERMISSIONS;