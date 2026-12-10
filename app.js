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
connectDB();

app.use(helmet());
app.use(requestLogger);
app.use(express.json());
app.use(cors());

app.use("/api/events", require("./routes/event.routes.js"));
app.use("/api/auth", require("./routes/authRoutes.js"));
app.use("/api/admin", require("./routes/adminRoutes.js"));

app.use((req, res, next) =>
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404))
);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server is listening on PORT ${PORT}`);
});
