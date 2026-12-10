const mongoose = require('mongoose');
const User = require('../models/user.model');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/admin/users?page=1&limit=10
exports.listUsers = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);

  const [users, total] = await Promise.all([
    User.find().sort('-createdAt').skip((page - 1) * limit).limit(limit),
    User.countDocuments(),
  ]);

  res.json({
    success: true,
    data: users,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// PATCH /api/admin/users/:id/role   body: { "role": "organiser" }
exports.changeRole = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new AppError('Invalid user ID.', 400);
  if (id === req.user._id.toString()) {
    throw new AppError('You cannot change your own role.', 400);
  }

  const user = await User.findByIdAndUpdate(
    id,
    { role: req.body.role },
    { new: true, runValidators: true }
  );
  if (!user) throw new AppError('User not found.', 404);

  res.json({ success: true, message: `Role updated to ${user.role}.`, data: { user } });
});
