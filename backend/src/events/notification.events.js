import {eventEmitter} from './eventEmitter.js';

export const NOTIFICATION_EVENTS = {
  CREATED: 'notification.created',
  READ: 'notification.read',
  DELETED: 'notification.deleted',
};

export const emitNotificationCreated = (notification) => {
  eventEmitter.emit(
    NOTIFICATION_EVENTS.CREATED,
    notification
  );
};

export const emitNotificationRead = (notification) => {
  eventEmitter.emit(
    NOTIFICATION_EVENTS.READ,
    notification
  );
};

export const emitNotificationDeleted = (notification) => {
  eventEmitter.emit(
    NOTIFICATION_EVENTS.DELETED,
    notification
  );
};