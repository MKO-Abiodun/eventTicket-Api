const crypto = require("node:crypto");
const mongoose = require("mongoose");
const Booking = require("../models/booking.model");
const Event = require("../models/event.model");
const AppError = require("../utils/AppError");

const bookingEventFields = "title date venue city category organiser capacity bookedSeats";

const getExistingBooking = (attendeeId, idempotencyKey) =>
  Booking.findOne({ attendee: attendeeId, idempotencyKey })
    .populate({ path: "event", select: bookingEventFields });

const ensureSameRequest = (booking, eventId, seats) => {
  const existingEventId = booking.event?._id || booking.event;
  if (String(existingEventId) !== String(eventId) || booking.seats !== seats) {
    throw new AppError("This idempotency key was already used for a different booking.", 409);
  }
};

const getRemainingSeats = (event) => (
  event ? Math.max(0, event.capacity - event.bookedSeats) : null
);

const createBooking = async ({ eventId, attendeeId, seats, idempotencyKey }) => {
  if (idempotencyKey) {
    const existing = await getExistingBooking(attendeeId, idempotencyKey);
    if (existing) {
      ensureSameRequest(existing, eventId, seats);
      return {
        booking: existing,
        remainingSeats: getRemainingSeats(existing.event),
        replayed: true
      };
    }
  }

  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      const now = new Date();
      const event = await Event.findOneAndUpdate(
        {
          _id: eventId,
          published: true,
          status: "scheduled",
          date: { $gt: now },
          $expr: {
            $gte: [
              { $subtract: ["$capacity", "$bookedSeats"] },
              seats
            ]
          }
        },
        { $inc: { bookedSeats: seats } },
        { new: true, runValidators: true, session }
      );

      if (!event) {
        const currentEvent = await Event.findById(eventId)
          .select("published status date capacity bookedSeats")
          .session(session);

        if (!currentEvent) {
          throw new AppError("Event not found.", 404);
        }

        if (
          !currentEvent.published ||
          currentEvent.status !== "scheduled" ||
          currentEvent.date <= now
        ) {
          throw new AppError("This event is not open for booking.", 409);
        }

        throw new AppError("There are not enough seats remaining for this booking.", 409);
      }

      const [booking] = await Booking.create([{
        bookingReference: `BKG-${crypto.randomBytes(12).toString("hex").toUpperCase()}`,
        event: event._id,
        attendee: attendeeId,
        seats,
        ...(idempotencyKey ? { idempotencyKey } : {})
      }], { session });

      result = {
        booking,
        event,
        remainingSeats: getRemainingSeats(event),
        replayed: false
      };
    }, {
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
      readPreference: "primary"
    });
  } catch (error) {
    if (idempotencyKey) {
      const existing = await getExistingBooking(attendeeId, idempotencyKey);
      if (existing) {
        ensureSameRequest(existing, eventId, seats);
        return {
          booking: existing,
          remainingSeats: getRemainingSeats(existing.event),
          replayed: true
        };
      }
    }
    throw error;
  } finally {
    await session.endSession();
  }

  return result;
};

module.exports = { createBooking };
