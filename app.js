
require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");

const errorHandler = require("./middlewares/errorHandler.js");
const requestLogger = require("./middlewares/requestLogger.js");
const AppError = require("./utils/AppError.js");
const connectDB = require("./database/connectDB.js");

const PORT = process.env.PORT || 5000;

const app = express();

// Security and request middleware
app.use(helmet());
app.use(requestLogger);
app.use(express.json());
app.use(cors());

// Authentication routes (Build 3 & 4)
app.use("/api/auth", require("./routes/authRoutes.js"));
app.use("/api/admin", require("./routes/adminRoutes.js"));

// Event management routes (Build 5 & 6)
app.use("/api/events", require("./routes/event.routes.js"));
// Booking routes (Builds 7 & 8)
app.use("/api/bookings", require("./routes/booking.routes.js"));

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
