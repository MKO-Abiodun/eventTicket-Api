const jwt = require('jsonwebtoken');
const User = require('../models/user.model');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const signToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });

// POST /api/auth/register  (public)
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (await User.findOne({ email })) {
    throw new AppError('An account with that email already exists.', 409);
  }
  // role is never read from the request: schema default = "attendee"
  const user = await User.create({ name, email, password });

  res.status(201).json({
    success: true,
    message: 'Account created successfully.',
    data: { user, token: signToken(user) },
  });
});

// POST /api/auth/login  (public)
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');

  // Same message for "unknown email" and "wrong password" so attackers can't enumerate accounts
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password.', 401);
  }

  res.status(200).json({
    success: true,
    message: 'Login successful.',
    data: { user, token: signToken(user) },
  });
});

// GET /api/auth/me  (protected)
exports.getMe = (req, res) => {
  res.status(200).json({ success: true, data: { user: req.user } });
};

// PATCH /api/auth/me  (protected) - name/email only; role is rejected by the schema
exports.updateMe = asyncHandler(async (req, res) => {
  if (req.body.email && req.body.email !== req.user.email) {
    if (await User.findOne({ email: req.body.email })) {
      throw new AppError('That email is already in use.', 409);
    }
  }
  Object.assign(req.user, req.body);
  await req.user.save();
  res.status(200).json({ success: true, message: 'Profile updated.', data: { user: req.user } });
});
