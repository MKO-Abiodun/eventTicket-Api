
const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    index: true,
    maxlength: 150
  },

  description: {
    type: String,
    required: false,
    trim: true,
    maxlength: 5000
  },

  date: {
    type: Date,
    required: true
  },

  venue: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },

  city: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
    index: true
  },

  category: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
    index: true
  },

  capacity: {
    type: Number,
    required: true,
    validate: {
      validator: Number.isInteger,
      message: "Capacity must be a positive whole number"
    },
    min: [1, "Capacity must be at least 1"]
  },

  // Number of seats already booked
  bookedSeats: {
    type: Number,
    default: 0,
    min: [0, "Booked seats cannot be negative"],
    validate: {
      validator: Number.isInteger,
      message: "Booked seats must be a whole number"
    }
  },

  organiser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },

  published: {
    type: Boolean,
    default: true
  },

  status: {
    type: String,
    enum: ["scheduled", "cancelled"],
    default: "scheduled",
    index: true
  }

}, { timestamps: true });

// Validate event dates and booked-seat capacity
eventSchema.pre("validate", function validateFutureDate() {
  if (this.isNew && this.date && this.date <= new Date()) {
    throw new Error("Event date must be in the future");
  }

  if (this.bookedSeats > this.capacity) {
    throw new Error("Booked seats cannot exceed event capacity");
  }
});

// Database indexes
eventSchema.index({ title: "text" });

eventSchema.index({
  date: 1,
  city: 1,
  category: 1,
  status: 1
});

// Calculate remaining seats automatically
eventSchema.virtual("remainingSeats").get(function () {
  return Math.max(0, this.capacity - this.bookedSeats);
});

// Include virtual properties in JSON responses
eventSchema.set("toJSON", { virtuals: true });

module.exports = mongoose.model("Event", eventSchema);
