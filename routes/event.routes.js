
const express = require("express");
const router = express.Router();

const validate = require("../middlewares/validate");

const {
  protect,
  authorize,
  requireEventOwner
} = require("../middlewares/auth");

const {
  createEventSchema,
  updateEventSchema
} = require("../validations/event.validation");

const {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent
} = require("../controllers/event.controller");

// CREATE EVENT - Organisers and administrators only
router.post(
  "/",
  protect,
  authorize("organiser", "administrator"),
  validate(createEventSchema),
  createEvent
);

// GET ALL PUBLIC EVENTS
// Build 6 filtering, sorting and pagination are handled
// by the updated getAllEvents controller.
router.get("/", getAllEvents);

// GET SINGLE PUBLIC EVENT
router.get("/:id", getEventById);

// UPDATE EVENT - Owner or administrator
router.put(
  "/:id",
  protect,
  authorize("organiser", "administrator"),
  requireEventOwner,
  validate(updateEventSchema),
  updateEvent
);

// CANCEL EVENT - Owner or administrator
router.delete(
  "/:id",
  protect,
  authorize("organiser", "administrator"),
  requireEventOwner,
  deleteEvent
);

module.exports = router;
