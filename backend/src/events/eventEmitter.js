import { EventEmitter } from 'node:events';

const eventEmitter = new EventEmitter();

eventEmitter.setMaxListeners(50);

const emitEvent = (eventName, payload = {}) => {
  return eventEmitter.emit(eventName, payload);
};

const onEvent = (eventName, listener) => {
  eventEmitter.on(eventName, listener);

  return () => {
    eventEmitter.off(eventName, listener);
  };
};

const onceEvent = (eventName, listener) => {
  eventEmitter.once(eventName, listener);

  return () => {
    eventEmitter.off(eventName, listener);
  };
};

const offEvent = (eventName, listener) => {
  eventEmitter.off(eventName, listener);
};

export {
  eventEmitter,
  emitEvent,
  onEvent,
  onceEvent,
  offEvent,
};