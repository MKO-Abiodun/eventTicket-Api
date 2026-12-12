
const Joi = require("joi");

const createBookingSchema = Joi.object({
  seats: Joi.number()
    .integer()
    .min(1)
    .required()
    .messages({
      "number.base": "Seats must be a number",
      "number.integer": "Seats must be a whole number",
      "number.min": "You must book at least one seat",
      "any.required": "Number of seats is required"
    })
});

module.exports = {
  createBookingSchema
};
