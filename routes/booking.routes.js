


const express = require("express");
const router = express.Router();

const {
  protect,
  authorize
} = require("../middlewares/auth");

const validate = require("../middlewares/validation.middleware");

const {
  createBookingSchema
} = require("../validations/booking.validation");

const {
  createBooking,
  getMyBookings,
  getEventBookings,
  getBookingById,
  getAllBookings,
  cancelBooking
} = require("../controllers/booking.controller");

// CREATE BOOKING - Authenticated attendees only
router.post(
  "/events/:eventId",
  protect,
  authorize("attendee"),
  validate(createBookingSchema),
  createBooking
);

// GET MY BOOKINGS - Attendees only
router.get(
  "/my",
  protect,
  authorize("attendee"),
  getMyBookings
);

// GET BOOKINGS FOR AN EVENT - Organisers and administrators
router.get(
  "/event/:eventId",
  protect,
  authorize("organiser", "administrator"),
  getEventBookings
);

// GET ALL BOOKINGS - Administrators only
router.get(
  "/",
  protect,
  authorize("administrator"),
  getAllBookings
);

// CANCEL BOOKING - Booking owner or administrator
router.patch(
  "/:id/cancel",
  protect,
  authorize("attendee", "administrator"),
  cancelBooking
);

// GET A SINGLE BOOKING - Ownership checked by controller
router.get(
  "/:id",
  protect,
  authorize("attendee", "organiser", "administrator"),
  getBookingById
);

module.exports = router;
