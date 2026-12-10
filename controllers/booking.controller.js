

const mongoose = require("mongoose");
const { randomBytes } = require("crypto");

const Booking = require("../models/booking.model");
const Event = require("../models/event.model");

const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

// Generate a unique booking reference
const generateBookingReference = () => {
  return `BK-${Date.now()}-${randomBytes(4).toString("hex").toUpperCase()}`;
};

// CREATE A NEW BOOKING
exports.createBooking = asyncHandler(async (req, res) => {
  const { eventId } = req.params;
  const { seats } = req.body;

  if (!mongoose.isValidObjectId(eventId)) {
    throw new AppError("Invalid event ID.", 400);
  }

  if (!Number.isInteger(seats) || seats < 1) {
    throw new AppError("Seats must be a positive whole number.", 400);
  }

  const attendeeId = req.user._id;
  const email = req.user.email;

  if (!email) {
    throw new AppError("Your account does not have an email address.", 400);
  }

  const eventObjectId = new mongoose.Types.ObjectId(eventId);

  // Optional idempotency protection
  const idempotencyKey = (req.get("Idempotency-Key") || "").trim();

  if (idempotencyKey.length > 128) {
    throw new AppError("Idempotency key is too long.", 400);
  }

  const checkExistingBooking = (existingBooking) => {
    if (
      existingBooking.event.toString() !== eventObjectId.toString() ||
      existingBooking.seats !== seats
    ) {
      throw new AppError(
        "This idempotency key was already used for a different booking.",
        409
      );
    }
  };

  // Check for an existing booking
  if (idempotencyKey) {
    const existingBooking = await Booking.findOne({
      attendee: attendeeId,
      idempotencyKey
    });

    if (existingBooking) {
      checkExistingBooking(existingBooking);

      return res.status(200).json({
        success: true,
        message: "This booking has already been created.",
        data: {
          booking: existingBooking
        }
      });
    }
  }

  // Start MongoDB transaction
  const session = await mongoose.startSession();

  let booking;
  let remainingSeats;
  let repeatedRequest = false;

  try {
    await session.withTransaction(async () => {
      // Reset values if transaction callback is retried
      booking = undefined;
      remainingSeats = undefined;
      repeatedRequest = false;

      // Check duplicate request inside transaction
      if (idempotencyKey) {
        const existingBooking = await Booking.findOne({
          attendee: attendeeId,
          idempotencyKey
        }).session(session);

        if (existingBooking) {
          checkExistingBooking(existingBooking);
          booking = existingBooking;
          repeatedRequest = true;
          return;
        }
      }

      // Atomically reserve available seats
      const event = await Event.findOneAndUpdate(
        {
          _id: eventObjectId,
          published: true,
          status: "scheduled",
          date: { $gt: new Date() },
          $expr: {
            $lte: [
              {
                $add: [
                  { $ifNull: ["$bookedSeats", 0] },
                  seats
                ]
              },
              "$capacity"
            ]
          }
        },
        {
          $inc: { bookedSeats: seats }
        },
        {
          new: true,
          session
        }
      );

      // Determine why booking failed
      if (!event) {
        const currentEvent = await Event.findById(eventObjectId)
          .session(session);

        if (!currentEvent) {
          throw new AppError("Event not found.", 404);
        }

        if (
          currentEvent.status !== "scheduled" ||
          !currentEvent.published ||
          currentEvent.date <= new Date()
        ) {
          throw new AppError(
            "This event is not open for booking.",
            409
          );
        }

        throw new AppError(
          "Insufficient seats available for this booking.",
          409
        );
      }

      // Create booking inside the transaction
      const createdBookings = await Booking.create(
        [{
          bookingReference: generateBookingReference(),
          event: event._id,
          attendee: attendeeId,
          email: email,
          seats: seats,
          status: "confirmed",
          ...(idempotencyKey ? { idempotencyKey } : {})
        }],
        { session }
      );

      booking = createdBookings[0];

      remainingSeats = event.capacity - event.bookedSeats;
    });

  } catch (error) {
    // Handle duplicate-key race conditions
    if (error.code !== 11000 || !idempotencyKey) {
      throw error;
    }

  } finally {
    await session.endSession();
  }

  // Recover original booking after duplicate request
  if (!booking && idempotencyKey) {
    const existingBooking = await Booking.findOne({
      attendee: attendeeId,
      idempotencyKey
    });

    if (!existingBooking) {
      throw new AppError(
        "Booking could not be completed because of a duplicate request.",
        409
      );
    }

    checkExistingBooking(existingBooking);
    booking = existingBooking;
    repeatedRequest = true;
  }

  return res.status(repeatedRequest ? 200 : 201).json({
    success: true,
    message: repeatedRequest
      ? "This booking has already been created."
      : "Booking created successfully.",
    data: {
      booking,
      ...(remainingSeats !== undefined ? { remainingSeats } : {})
    }
  });
});

// VALIDATE PAGINATION PARAMETERS
const getPagination = (req) => {
  const page = req.query.page === undefined
    ? 1
    : Number(req.query.page);

  const limit = req.query.limit === undefined
    ? 10
    : Number(req.query.limit);

  if (!Number.isInteger(page) || page < 1) {
    throw new AppError("Page must be a positive whole number.", 400);
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError(
      "Page size must be between 1 and 100.",
      400
    );
  }

  return {
    page,
    limit,
    skip: (page - 1) * limit
  };
};

// GET MY BOOKINGS
exports.getMyBookings = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req);

  const filter = {
    attendee: req.user._id
  };

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .select("bookingReference event seats status createdAt")
      .populate("event", "title date venue city category status")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),

    Booking.countDocuments(filter)
  ]);

  const totalPages = Math.ceil(total / limit);

  res.status(200).json({
    success: true,
    data: {
      bookings,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1
      }
    }
  });
});

// GET BOOKINGS FOR AN EVENT
exports.getEventBookings = asyncHandler(async (req, res) => {
  const { eventId } = req.params;

  if (!mongoose.isValidObjectId(eventId)) {
    throw new AppError("Invalid event ID.", 400);
  }

  const event = await Event.findById(eventId)
    .select("title date venue organiser");

  if (!event) {
    throw new AppError("Event not found.", 404);
  }

  // Organisers can only view their own events
  // Administrators can view any event
  const organiserId = event.organiser
    ? event.organiser.toString()
    : "";

  if (
    req.user.role !== "administrator" &&
    organiserId !== req.user._id.toString()
  ) {
    throw new AppError(
      "You are not authorised to view bookings for this event.",
      403
    );
  }

  const { page, limit, skip } = getPagination(req);

  const filter = {
    event: event._id
  };

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .select("bookingReference event attendee seats status createdAt")
      .populate("attendee", "name")
      .populate("event", "title date venue")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),

    Booking.countDocuments(filter)
  ]);

  const totalPages = Math.ceil(total / limit);

  res.status(200).json({
    success: true,
    data: {
      event: {
        id: event._id,
        title: event.title
      },
      bookings,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1
      }
    }
  });
});

// GET A SINGLE BOOKING BY ID
exports.getBookingById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid booking ID.", 400);
  }

  const booking = await Booking.findById(id)
    .select("bookingReference event attendee seats status createdAt")
    .populate("event", "title date venue city organiser")
    .populate("attendee", "name");

  if (!booking) {
    throw new AppError("Booking not found.", 404);
  }

  // Administrators can view any booking
  if (req.user.role === "administrator") {
    // Access permitted
  }

  // Attendees can only view their own bookings
  else if (req.user.role === "attendee") {
    if (
      !booking.attendee ||
      booking.attendee._id.toString() !== req.user._id.toString()
    ) {
      throw new AppError(
        "You are not authorised to view this booking.",
        403
      );
    }
  }

  // Organisers can only view bookings for their own events
  else if (req.user.role === "organiser") {
    const organiserId = booking.event?.organiser
      ? booking.event.organiser.toString()
      : "";

    if (organiserId !== req.user._id.toString()) {
      throw new AppError(
        "You are not authorised to view this booking.",
        403
      );
    }
  }

  else {
    throw new AppError(
      "You do not have permission to view this booking.",
      403
    );
  }

  res.status(200).json({
    success: true,
    data: {
      booking: {
        id: booking._id,
        bookingReference: booking.bookingReference,
        event: booking.event
          ? {
              id: booking.event._id,
              title: booking.event.title,
              date: booking.event.date,
              venue: booking.event.venue,
              city: booking.event.city
            }
          : booking.event,
        attendee: booking.attendee
          ? {
              id: booking.attendee._id,
              name: booking.attendee.name
            }
          : booking.attendee,
        seats: booking.seats,
        status: booking.status,
        bookingDate: booking.createdAt
      }
    }
  });
});

// GET ALL BOOKINGS (ADMINISTRATORS ONLY)
exports.getAllBookings = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req);

  const [bookings, total] = await Promise.all([
    Booking.find({})
      .select("bookingReference event attendee seats status createdAt")
      .populate("event", "title date venue city")
      .populate("attendee", "name")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),

    Booking.countDocuments({})
  ]);

  const totalPages = Math.ceil(total / limit);

  res.status(200).json({
    success: true,
    data: {
      bookings,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1
      }
    }
  });
});

// CANCEL A BOOKING
exports.cancelBooking = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid booking ID.", 400);
  }

  const session = await mongoose.startSession();

  let cancelledBooking;
  let remainingSeats;
  let alreadyCancelled = false;

  try {
    await session.withTransaction(async () => {
      // Reset values if transaction callback is retried
      cancelledBooking = undefined;
      remainingSeats = undefined;
      alreadyCancelled = false;

      const booking = await Booking.findById(id).session(session);

      if (!booking) {
        throw new AppError("Booking not found.", 404);
      }

      // Attendees may cancel their own bookings.
      // Administrators may cancel any booking.
      const isOwner =
        booking.attendee.toString() === req.user._id.toString();

      if (
        req.user.role !== "administrator" &&
        !isOwner
      ) {
        throw new AppError(
          "You are not authorised to cancel this booking.",
          403
        );
      }

      // Do not restore seats twice
      if (booking.status === "cancelled") {
        cancelledBooking = booking;
        alreadyCancelled = true;
        return;
      }

      // Restore the reserved seats atomically
      const event = await Event.findOneAndUpdate(
        {
          _id: booking.event,
          $expr: {
            $gte: [
              { $ifNull: ["$bookedSeats", 0] },
              booking.seats
            ]
          }
        },
        {
          $inc: { bookedSeats: -booking.seats }
        },
        {
          new: true,
          session
        }
      );

      if (!event) {
        throw new AppError(
          "Unable to restore seats. Please check the event seat count.",
          409
        );
      }

      // Mark booking as cancelled
      booking.status = "cancelled";
      await booking.save({ session });

      cancelledBooking = booking;
      remainingSeats = event.capacity - event.bookedSeats;
    });

  } finally {
    await session.endSession();
  }

  return res.status(200).json({
    success: true,
    message: alreadyCancelled
      ? "This booking has already been cancelled."
      : "Booking cancelled successfully.",
    data: {
      booking: cancelledBooking,
      ...(remainingSeats !== undefined ? { remainingSeats } : {})
    }
  });
});

