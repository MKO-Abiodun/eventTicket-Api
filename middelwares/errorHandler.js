
const errorHandler = (error, req, res, next) => {
  if (error.name === "ValidationError") {
    const details = Object.values(error.errors).map((item) => ({
      field: item.path,
      message: item.message
    }));
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: details
    });
  }
  if (error.name === "CastError") {
    return res.status(400).json({ success: false, message: "Invalid resource identifier" });
  }
  if (error.code === 11000) {
    return res.status(409).json({ success: false, message: "A record with that unique value already exists" });
  }
  const statusCode = error.statusCode || 500;
  if (statusCode === 500) console.error(error);
  return res.status(statusCode).json({
    success: false,
    message: statusCode === 500 ? "An unexpected server error occurred" : error.message,
    ...(error.errors ? { errors: error.errors } : {})
  });
}

module.exports = errorHandler;