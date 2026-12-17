export const NOTIFICATION_TYPES = Object.freeze({
  APPLICATION_RECEIVED: 'application_received',
  APPLICATION_STATUS_CHANGED: 'application_status_changed',
  CONNECTION_REQUEST: 'connection_request',
  CONNECTION_ACCEPTED: 'connection_accepted',
  NEW_MESSAGE: 'new_message',
  NEW_POST: 'new_post',
  JOB_RECOMMENDATION: 'job_recommendation',
  PAYMENT_SUCCESS: 'payment_success',
  PAYMENT_FAILED: 'payment_failed',
  SUBSCRIPTION_ACTIVATED: 'subscription_activated',
  SUBSCRIPTION_EXPIRED: 'subscription_expired',
  SYSTEM: 'system',
});

export const NOTIFICATION_TYPE_VALUES = Object.freeze(
  Object.values(NOTIFICATION_TYPES),
);

export default NOTIFICATION_TYPES;