const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema({
  bookingReference: { type: String, required: true, unique: true, index: true },
  event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true, index: true },
  attendee: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  email: { type: String, required: true, trim: true, format: email, lowercase: true },
  seats: {
    type: Number,
    required: true,
    validate: { validator: Number.isInteger, message: "Seats must be a whole number" },
    min: [1, "Seats must be at least 1"]
  },
  status: { type: String, enum: ["confirmed", "cancelled"], default: "confirmed", index: true },
  idempotencyKey: { type: String, trim: true, index: true, sparse: true }
}, { timestamps: true });

bookingSchema.index({ attendee: 1, createdAt: -1 });
bookingSchema.index({ event: 1, createdAt: -1 });
bookingSchema.index({ attendee: 1, idempotencyKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("Booking", bookingSchema);
