const asyncHandler = (handler) => {
  if (typeof handler !== 'function') {
    throw new TypeError('asyncHandler requires a function.');
  }

  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
};

export default asyncHandler;