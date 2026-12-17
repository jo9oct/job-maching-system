import {eventEmitter} from './eventEmitter.js';

export const USER_EVENTS = {
  CREATED: 'user.created',
  UPDATED: 'user.updated',
  DEACTIVATED: 'user.deactivated',
  DELETED: 'user.deleted',
};

export const emitUserCreated = (user) => {
  eventEmitter.emit(
    USER_EVENTS.CREATED,
    user
  );
};

export const emitUserUpdated = (user) => {
  eventEmitter.emit(
    USER_EVENTS.UPDATED,
    user
  );
};

export const emitUserDeactivated = (user) => {
  eventEmitter.emit(
    USER_EVENTS.DEACTIVATED,
    user
  );
};

export const emitUserDeleted = (user) => {
  eventEmitter.emit(
    USER_EVENTS.DELETED,
    user
  );
};