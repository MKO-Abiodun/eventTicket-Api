
const Joi = require("joi");

const createEventSchema = Joi.object({
  title: Joi.string().trim().min(5).max(120).required(),

  description: Joi.string().trim().required(),

  date: Joi.date().iso().greater("now").required(),

  venue: Joi.string().trim().required(),

  city: Joi.string().trim().required(),

  category: Joi.string().required(),

  capacity: Joi.number().integer().min(1).required()
});

const updateEventSchema = Joi.object({
  title: Joi.string().trim().min(5).max(120),

  description: Joi.string().trim(),

  date: Joi.date().iso().greater("now"),

  venue: Joi.string().trim(),

  city: Joi.string().trim(),

  category: Joi.string(),

  capacity: Joi.number().integer().min(1)
}).min(1);

module.exports = {
  createEventSchema,
  updateEventSchema
};
