const Joi = require("joi");

exports.createBookingSchema = Joi.object({
  eventId: Joi.string().hex().length(24).required(),
  seats: Joi.number().integer().min(1).required(),
  idempotencyKey: Joi.string().trim().min(1).max(128)
});

exports.paginationSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10)
}).unknown(false);
