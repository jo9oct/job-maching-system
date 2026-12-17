import {eventEmitter} from './eventEmitter.js';

export const APPLICATION_EVENTS = {
  CREATED: 'application.created',
  STATUS_CHANGED: 'application.statusChanged',
  WITHDRAWN: 'application.withdrawn',
};

export const emitApplicationCreated = (application) => {
  eventEmitter.emit(
    APPLICATION_EVENTS.CREATED,
    application
  );
};

export const emitApplicationStatusChanged = (
  application,
  previousStatus
) => {
  eventEmitter.emit(
    APPLICATION_EVENTS.STATUS_CHANGED,
    {
      application,
      previousStatus,
    }
  );
};

export const emitApplicationWithdrawn = (application) => {
  eventEmitter.emit(
    APPLICATION_EVENTS.WITHDRAWN,
    application
  );
};