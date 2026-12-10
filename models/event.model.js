const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, index: true, maxlength: 150 },
  description: { type: String, required: false, trim: true, maxlength: 5000 },
  date: { type: Date, required: true },
  venue: { type: String, required: true, trim: true, maxlength: 200 },
  city: { type: String, required: true, trim: true, maxlength: 100, index: true },
  category: { type: String, required: true, trim: true, maxlength: 100, index: true },
  capacity: {
    type: Number,
    required: true,
    validate: {
      validator: Number.isInteger,
      message: "Capacity must be a positive whole number"
    },
    min: [1, "Capacity must be at least 1"]
  },
  bookedSeats: { type: Number, default: 0, min: 1 },
  organiser: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  published: { type: Boolean, default: true },
  status: { type: String, enum: ["scheduled", "cancelled"], default: "scheduled", index: true }
}, { timestamps: true });

eventSchema.pre("validate", function validateFutureDate(next) {
  if (this.date && this.date <= new Date()) {
    return next(new Error("Event date must be in the future"));
  }
  if (this.bookedSeats > this.capacity) {
    return next(new Error("Booked seats cannot exceed event capacity"));
  }
  next();
});

eventSchema.index({ title: "text" });
eventSchema.index({ date: 1, city: 1, category: 1, status: 1 });

eventSchema.virtual("remainingSeats").get(function () {
  return Math.max(0, this.capacity - this.bookedSeats);
});

eventSchema.set("toJSON", { virtuals: true });

module.exports = mongoose.model("Event", eventSchema);
