
require("dotenv").config();

const mongoose = require("mongoose");
const User = require("./models/user.model");

const resetPassword = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const user = await User.findOne({ email: "emstar@example.com" });

    if (!user) {
      console.log("Emstar account not found.");
      return;
    }

    user.password = "EmstarNew2026!";
    await user.save();

    console.log("Password reset successfully.");
    console.log("Role:", user.role);
  } catch (error) {
    console.error(error.message);
  } finally {
    await mongoose.disconnect();
  }
};

resetPassword();
