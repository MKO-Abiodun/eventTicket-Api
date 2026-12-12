
require("dotenv").config();

const mongoose = require("mongoose");
const User = require("../models/user.model");

async function resetAdminPassword() {
  try {
    const email = (process.env.ADMIN_EMAIL || "")
      .trim()
      .toLowerCase();

    const newPassword = process.env.ADMIN_PASSWORD;

    if (!email || !newPassword) {
      throw new Error("ADMIN_EMAIL or ADMIN_PASSWORD is missing.");
    }

    await mongoose.connect(process.env.MONGODB_URI);

    const admin = await User.findOne({
      email,
      role: "administrator"
    }).select("+password");

    if (!admin) {
      throw new Error("Administrator account not found.");
    }

    // Update password. The User model will hash it automatically.
    admin.password = newPassword;
    await admin.save();

    // Verify the newly saved password
    const matches = await admin.comparePassword(newPassword);

    console.log("Administrator password reset successfully.");
    console.log("Password verification:", matches);

  } catch (error) {
    console.error("Password reset failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

resetAdminPassword();
