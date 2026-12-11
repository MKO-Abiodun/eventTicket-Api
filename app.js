

require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");

const errorHandler = require("./middlewares/errorHandler.js");
const requestLogger = require("./middlewares/requestLogger.js");
const AppError = require("./utils/AppError.js");
const connectDB = require("./database/connectDB.js");

// Routes
const authRoutes = require("./routes/authRoutes.js");
const adminRoutes = require("./routes/adminRoutes.js");
const eventRoutes = require("./routes/event.routes.js");
const bookingRoutes = require("./routes/booking.routes.js");

const PORT = process.env.PORT || 5000;

const app = express();

// Global security and request middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);

// Welcome route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to Event Discovery and Ticketing API"
  });
});

// Authentication routes
app.use("/api/auth", authRoutes);

// Administrator routes
app.use("/api/admin", adminRoutes);

// Event management routes (Builds 5 & 6)
app.use("/api/events", eventRoutes);

// Booking routes (Builds 7 & 8)
app.use("/api/bookings", bookingRoutes);

// Handle unknown routes
app.use((req, res, next) => {
  next(
    new AppError(
      `Route not found: ${req.method} ${req.originalUrl}`,
      404
    )
  );
});

// Central error handler (must come last)
app.use(errorHandler);

// Start server only after database connection
const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`Server is listening on PORT ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();

module.exports = app;