const validationMiddleware = (schema, property = 'body') => {
  if (!schema || typeof schema.validate !== 'function') {
    throw new TypeError(
      'A valid Joi schema is required for validation.',
    );
  }

  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      allowUnknown: false,
      stripUnknown: true,
    });

    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message,
      }));

      return res.status(400).json({
        success: false,
        message: 'Validation failed.',
        errors,
      });
    }

    try {
      req[property] = value;
    } catch {
      Object.defineProperty(req, property, {
        value,
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }

    next();
  };
};

export default validationMiddleware;
