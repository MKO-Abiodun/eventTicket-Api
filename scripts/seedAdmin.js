// Usage: node scripts/seedAdmin.js
// Needs MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD in .env  -> the only way to create the first admin.
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/user.model');

(async () => {
  const { MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!MONGODB_URI || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.error('Set MONGODB_URI, ADMIN_EMAIL and ADMIN_PASSWORD first.');
    process.exit(1);
  }
  await mongoose.connect(MONGODB_URI);
  let user = await User.findOne({ email: ADMIN_EMAIL.toLowerCase() });
  if (user) { user.role = 'administrator'; await user.save(); console.log('Existing user promoted to admin.'); }
  else { await User.create({ name: 'Platform Admin', email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: 'administrator' }); console.log('Admin created.'); }
  await mongoose.disconnect();
})();
