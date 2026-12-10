
require("dotenv").config();

const mongoose = require("mongoose");
const User = require("../models/user.model");

async function checkAdmin() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const email = (process.env.ADMIN_EMAIL || "")
      .trim()
      .toLowerCase();

    const user = await User.findOne({ email }).select("+password");

    console.log("Admin account found:", Boolean(user));
    console.log("Admin role:", user ? user.role : "Not found");

    const passwordMatches = user
      ? await user.comparePassword(process.env.ADMIN_PASSWORD || "")
      : false;

    console.log("Password matches .env:", passwordMatches);

  } catch (error) {
    console.error("Diagnostic error:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

checkAdmin();
