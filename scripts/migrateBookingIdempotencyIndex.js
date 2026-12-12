require("dotenv").config();

const mongoose = require("mongoose");

mongoose.set("autoIndex", false);

const Booking = require("../models/booking.model");

const migrate = async () => {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI must be set.");
  }

  await mongoose.connect(process.env.MONGODB_URI);

  let indexes = [];
  try {
    indexes = await Booking.collection.indexes();
  } catch (error) {
    if (error.code !== 26 && error.codeName !== "NamespaceNotFound") {
      throw error;
    }
  }

  const obsoleteIndex = indexes.find((index) =>
    index.sparse &&
    index.unique &&
    index.key.attendee === 1 &&
    index.key.idempotencyKey === 1
  );

  if (obsoleteIndex) {
    await Booking.collection.dropIndex(obsoleteIndex.name);
  }

  await Booking.createIndexes();
  console.log("Booking indexes are up to date.");
};

migrate()
  .catch((error) => {
    console.error("Booking index migration failed:", error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
