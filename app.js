require("dotenv").config();
const express = require("express");
const Joi =require("joi");
const helmet = require("helmet");
const cors = require("cors");
const errorHandler = require("./middelwares/errorHandler.js");
const requestLogger = require("./middelwares/requestLogger.js");
const PORT = process.env.PORT || 5000;
const connectDB = require("./database/connectDB.js");


const app = express();
connectDB();



app.use(helmet());
app.use(requestLogger);
app.use(express.json());
app.use(cors("*"));



app.use (errorHandler);
app.listen(PORT, () => {
  console.log(`Server is listening on PORT ${PORT}`);
});

