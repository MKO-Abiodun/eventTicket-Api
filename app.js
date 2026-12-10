
require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");

const errorHandler = require("./middlewares/errorHandler.js");
const requestLogger = require("./middlewares/requestLogger.js");
const connectDB = require("./database/connectDB.js");

const eventRoutes = require("./routes/event.routes");
const authRoutes = require("./routes/authRoutes.js");
const adminRoutes = require("./routes/adminRoutes.js");

const PORT = process.env.PORT || 5000;

const app = express();

// Database connection
connectDB();

// Global middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(helmet());
app.use(cors());
app.use(requestLogger);

// Welcome route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to Event Discovery and Ticketing API"
  });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/events", eventRoutes);

// Error handler (keep last)
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  console.log(`Server is listening on PORT ${PORT}`);
});
