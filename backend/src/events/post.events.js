import { eventEmitter } from './eventEmitter.js';

export const POST_EVENTS = {
  PUBLISHED: 'post.published',
};

export const emitPostPublished = (post) => {
  eventEmitter.emit(POST_EVENTS.PUBLISHED, post);
};
