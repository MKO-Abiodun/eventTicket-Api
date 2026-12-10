const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/user.model');
const Event = require('../models/event.model'); // teammate's Event model (Build 2) - needs an `organiser` ObjectId field
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

/** AUTHENTICATION: who are you? -> 401 on any problem */
exports.protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new AppError('Authentication required. Please log in.', 401);
  }
  const token = header.split(' ')[1];

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    const msg = err.name === 'TokenExpiredError'
      ? 'Your session has expired. Please log in again.'
      : 'Invalid token. Please log in again.';
    throw new AppError(msg, 401);
  }

  // Always load the role from the DB, never trust it from the token,
  // so a demoted/deleted user loses access immediately.
  const user = await User.findById(decoded.id);
  if (!user) throw new AppError('The account for this token no longer exists.', 401);

  req.user = user;
  next();
});

/** AUTHORISATION (role check): are you allowed? -> 403 */
exports.authorize = (...roles) => (req, res, next) => {
  if (!req.user) return next(new AppError('Authentication required.', 401));
  if (!roles.includes(req.user.role)) {
    return next(new AppError('You do not have permission to perform this action.', 403));
  }
  next();
};

/** AUTHORISATION (ownership): only the event's organiser (or an admin) may continue. */
exports.requireEventOwner = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new AppError('Invalid event ID.', 400);

  const event = await Event.findById(id);
  if (!event) throw new AppError('Event not found.', 404);

  const isOwner = event.organiser.toString() === req.user._id.toString();
  if (!isOwner && req.user.role !== 'administrator') {
    throw new AppError('You can only manage events that you own.', 403);
  }
  req.event = event; // controllers can reuse it, no second DB lookup
  next();
});
