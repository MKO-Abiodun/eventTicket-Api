const validate = require("../middlewares/validation.middleware");

const {
  createEventSchema,
  updateEventSchema
} = require("../validations/event.validation");

const express = require("express");
const router = express.Router();

const {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent
} = require("../controllers/event.controller");

// CREATE EVENT
router.post("/", validate(createEventSchema), createEvent);

// GET ALL EVENTS
router.get("/", getAllEvents);

// GET SINGLE EVENT
router.get("/:id", getEventById);

// UPDATE EVENT
router.put("/:id", validate(updateEventSchema), updateEvent);

// DELETE / CANCEL EVENT
router.delete("/:id", deleteEvent);

module.exports = router;
