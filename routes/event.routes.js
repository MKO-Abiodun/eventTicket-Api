
const express = require("express");
const router = express.Router();

const {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent
} = require("../controllers/event.controller");

const validate = require("../middlewares/validation.middleware");

const {
  createEventSchema,
  updateEventSchema
} = require("../validations/event.validation");

const {
  protect,
  authorize,
  requireEventOwner
} = require("../middlewares/auth");

// CREATE EVENT
router.post(
  "/",
  protect,
  authorize("organiser", "administrator"),
  validate(createEventSchema),
  createEvent
);

// GET ALL EVENTS
router.get("/", getAllEvents);

// GET SINGLE EVENT
router.get("/:id", getEventById);

// UPDATE EVENT
router.put(
  "/:id",
  protect,
  requireEventOwner,
  validate(updateEventSchema),
  updateEvent
);

// DELETE / CANCEL EVENT
router.delete(
  "/:id",
  protect,
  requireEventOwner,
  deleteEvent
);

module.exports = router;
