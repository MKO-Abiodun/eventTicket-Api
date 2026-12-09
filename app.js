<<<<<<< HEAD
require("dotenv").config();
const express = require("express");
const Joi =require("joi");
const helmet = require("helmet");
const cors = require("cors");
const errorHandler = require("./middlewares/errorHandler.js");
const requestLogger = require("./middlewares/requestLogger.js");
const PORT = process.env.PORT || 5000;
const connectDB = require("./database/connectDB.js");
const eventRoutes = require("./routes/event.routes");

const app = express();
connectDB();

app.use("/api/events", eventRoutes);

app.use(helmet());
app.use(requestLogger);
app.use(express.json());
app.use(cors("*"));



app.use (errorHandler);
app.listen(PORT, () => {
  console.log(`Server is listening on PORT ${PORT}`);
});

=======
require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const errorHandler = require("./middelwares/errorHandler.js");
const requestLogger = require("./middelwares/requestLogger.js");
const AppError = require("./utils/AppError.js");
const connectDB = require("./database/connectDB.js");
const PORT = process.env.PORT || 5000;


const app = express();
connectDB();

app.use(helmet());
app.use(requestLogger);
app.use(express.json());
app.use(cors()); // allow all origins for now; restrict to approved origins in Build 9

// Builds 3 & 4
app.use("/api/auth", require("./routes/authRoutes.js"));
app.use("/api/admin", require("./routes/adminRoutes.js"));
// Added by the other builds:
// app.use("/api/events", require("./routes/eventRoutes"));

// 404 for unknown routes (must come after all routes, before errorHandler)
app.use((req, res, next) =>
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404))
);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server is listening on PORT ${PORT}`);
});
>>>>>>> 2206f4c3730f5631dae433ebea09be1a26917d2e
