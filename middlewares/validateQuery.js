const AppError = require("../utils/AppError");

module.exports = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.query, {
    abortEarly: false,
    convert: true
  });

  if (error) {
    const errors = error.details.map((detail) => detail.message.replace(/"/g, ""));
    return next(new AppError("Invalid query parameters.", 400, errors));
  }

  req.validatedQuery = value;
  next();
};
