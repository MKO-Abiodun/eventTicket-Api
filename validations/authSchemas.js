const Joi = require('joi');

const password = Joi.string()
  .min(8)
  .max(72) // bcrypt only uses the first 72 bytes
  .pattern(/[a-z]/, 'lowercase')
  .pattern(/[A-Z]/, 'uppercase')
  .pattern(/\d/, 'number')
  .messages({
    'string.min': 'Password must be at least 8 characters',
    'string.pattern.name': 'Password must contain at least one {#name} character',
  });

// "role" is deliberately NOT in any public schema. Joi rejects unknown keys by default,
// so sending { role: "admin" } returns 400 instead of silently working.
const noRole = { 'object.unknown': '{#label} is not allowed' };

exports.registerSchema = Joi.object({
  name: Joi.string().trim().min(2).max(60).required(),
  email: Joi.string().trim().lowercase().email().required(),
  password: password.required(),
}).messages(noRole);

exports.loginSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().required(),
}).messages(noRole);

exports.updateProfileSchema = Joi.object({
  name: Joi.string().trim().min(2).max(60),
  email: Joi.string().trim().lowercase().email(),
}).min(1).messages(noRole);

exports.changeRoleSchema = Joi.object({
  role: Joi.string().valid('attendee', 'organiser', 'administrator').required(),
});
