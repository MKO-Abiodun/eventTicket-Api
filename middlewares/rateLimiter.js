const rateLimit = require('express-rate-limit');

const skip = () => process.env.NODE_ENV === 'test';

exports.authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip,
  message: { success: false, message: 'Too many attempts. Please try again in 15 minutes.' },
});
