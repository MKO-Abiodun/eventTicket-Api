const AppError = require('../utils/AppError');

module.exports = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body, { abortEarly: false });
  if (error) {
    const errors = error.details.map((d) => d.message.replace(/"/g, ''));
    return next(new AppError('Validation failed', 400, errors));
  }
  req.body = value;
  next();
};
