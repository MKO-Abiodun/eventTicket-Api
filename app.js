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

