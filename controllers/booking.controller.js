const mongoose = require("mongoose");
const Booking = require("../models/booking.model");
const Event = require("../models/event.model");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const bookingService = require("../services/booking.service");

const eventFields = "title date venue city category organiser capacity bookedSeats";
const populateEvent = { path: "event", select: eventFields };

const serializeBooking = (booking) => {
  const event = booking.event;
  const eventDetails = event && event._id
    ? {
      _id: event._id,
      title: event.title,
      date: event.date,
      venue: event.venue,
      city: event.city,
      category: event.category
    }
    : event;

  return {
    bookingReference: booking.bookingReference,
    event: eventDetails,
    seats: booking.seats,
    status: booking.status,
    bookedAt: booking.createdAt
  };
};

const sendBookingList = async (res, filter, pagination) => {
  const { page, limit } = pagination;
  const skip = (page - 1) * limit;
  const [bookings, totalRecords] = await Promise.all([
    Booking.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate(populateEvent),
    Booking.countDocuments(filter)
  ]);

  return res.status(200).json({
    success: true,
    pagination: {
      page,
      limit,
      totalRecords,
      totalPages: Math.ceil(totalRecords / limit)
    },
    data: bookings.map(serializeBooking)
  });
};

exports.createBooking = asyncHandler(async (req, res) => {
  const result = await bookingService.createBooking({
    eventId: req.body.eventId,
    attendeeId: req.user._id,
    seats: req.body.seats,
    idempotencyKey: req.body.idempotencyKey
  });

  res.status(result.replayed ? 200 : 201).json({
    success: true,
    message: result.replayed ? "Booking already processed." : "Booking created successfully.",
    data: {
      booking: serializeBooking(result.booking),
      remainingSeats: result.remainingSeats,
      idempotentReplay: result.replayed
    }
  });
});

exports.listBookings = asyncHandler(async (req, res) => {
  const filter = req.user.role === "administrator"
    ? {}
    : { attendee: req.user._id };
  await sendBookingList(res, filter, req.validatedQuery);
});

exports.listEventBookings = asyncHandler(async (req, res) => {
  const { eventId } = req.params;
  if (!mongoose.isValidObjectId(eventId)) {
    throw new AppError("Invalid event ID.", 400);
  }

  const event = await Event.findById(eventId).select("organiser");
  if (!event) throw new AppError("Event not found.", 404);
  if (
    req.user.role !== "administrator" &&
    event.organiser.toString() !== req.user._id.toString()
  ) {
    throw new AppError("You can only view bookings for events that you organise.", 403);
  }

  await sendBookingList(res, { event: event._id }, req.validatedQuery);
});

exports.getBooking = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Invalid booking ID.", 400);
  }

  const booking = await Booking.findById(id).populate(populateEvent);
  if (!booking) throw new AppError("Booking not found.", 404);

  if (req.user.role === "attendee") {
    if (booking.attendee.toString() !== req.user._id.toString()) {
      throw new AppError("Booking not found.", 404);
    }
  } else if (req.user.role === "organiser") {
    if (
      !booking.event ||
      booking.event.organiser.toString() !== req.user._id.toString()
    ) {
      throw new AppError("You can only view bookings for events that you organise.", 403);
    }
  } else if (req.user.role !== "administrator") {
    throw new AppError("You do not have permission to view this booking.", 403);
  }

  res.status(200).json({
    success: true,
    data: serializeBooking(booking)
  });
});
