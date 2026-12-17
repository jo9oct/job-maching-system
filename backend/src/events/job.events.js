import { eventEmitter } from './eventEmitter.js';

export const JOB_EVENTS = {
  PUBLISHED: 'job.published',
};

export const emitJobPublished = (job) => {
  eventEmitter.emit(JOB_EVENTS.PUBLISHED, job);
};
