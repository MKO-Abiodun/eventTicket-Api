const router = require("express").Router();
const {
  createBooking,
  getBooking,
  listBookings,
  listEventBookings
} = require("../controllers/booking.controller");
const { protect, authorize } = require("../middlewares/auth");
const validate = require("../middlewares/validation.middleware");
const validateQuery = require("../middlewares/validateQuery");
const {
  createBookingSchema,
  paginationSchema
} = require("../validations/bookingSchemas");

router.post(
  "/",
  protect,
  authorize("attendee"),
  validate(createBookingSchema),
  createBooking
);

router.get(
  "/",
  protect,
  authorize("attendee", "administrator"),
  validateQuery(paginationSchema),
  listBookings
);

router.get(
  "/events/:eventId",
  protect,
  authorize("organiser", "administrator"),
  validateQuery(paginationSchema),
  listEventBookings
);

router.get("/:id", protect, getBooking);

module.exports = router;
