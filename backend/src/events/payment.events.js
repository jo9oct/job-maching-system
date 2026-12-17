import {eventEmitter} from './eventEmitter.js';

export const PAYMENT_EVENTS = {
  CREATED: 'payment.created',
  SUCCESS: 'payment.success',
  FAILED: 'payment.failed',
  VERIFIED: 'payment.verified',
};

export const emitPaymentCreated = (payment) => {
  eventEmitter.emit(
    PAYMENT_EVENTS.CREATED,
    payment
  );
};

export const emitPaymentSuccess = (payment) => {
  eventEmitter.emit(
    PAYMENT_EVENTS.SUCCESS,
    payment
  );
};

export const emitPaymentFailed = (payment) => {
  eventEmitter.emit(
    PAYMENT_EVENTS.FAILED,
    payment
  );
};

export const emitPaymentVerified = (payment) => {
  eventEmitter.emit(
    PAYMENT_EVENTS.VERIFIED,
    payment
  );
};