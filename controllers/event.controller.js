
const Event = require("../models/event.model");

// CREATE EVENT
const createEvent = async (req, res, next) => {
  try {
    const {
      title,
      description,
      date,
      venue,
      city,
      category,
      capacity
    } = req.body;

    // Create event
    const event = await Event.create({
      title,
      description,
      date,
      venue,
      city,
      category,
      capacity,
      organiser: req.user._id,
      bookedSeats: 0
    });

    res.status(201).json({
      success: true,
      message: "Event created successfully",
      data: event
    });

  } catch (error) {
    next(error);
  }
};

// GET ALL PUBLIC EVENTS
const getAllEvents = async (req, res, next) => {
  try {
    const events = await Event.find({
      published: true,
      status: "scheduled"
    }).sort({ date: 1 });

    res.status(200).json({
      success: true,
      count: events.length,
      data: events
    });

  } catch (error) {
    next(error);
  }
};

// GET SINGLE EVENT
const getEventById = async (req, res, next) => {
  try {
    const event = await Event.findOne({
      _id: req.params.id,
      published: true,
      status: "scheduled"
    });

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found"
      });
    }

    res.status(200).json({
      success: true,
      data: event
    });

  } catch (error) {
    next(error);
  }
};

// UPDATE EVENT
const updateEvent = async (req, res, next) => {
  try {
    const {
      title,
      description,
      date,
      venue,
      city,
      category,
      capacity
    } = req.body;

    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found"
      });
    }

    // Prevent capacity from going below booked seats
    if (
      capacity !== undefined &&
      capacity < event.bookedSeats
    ) {
      return res.status(400).json({
        success: false,
        message: "Capacity cannot be less than booked seats"
      });
    }

    // Update permitted fields only
    if (title !== undefined) event.title = title;
    if (description !== undefined) event.description = description;
    if (date !== undefined) event.date = date;
    if (venue !== undefined) event.venue = venue;
    if (city !== undefined) event.city = city;
    if (category !== undefined) event.category = category;
    if (capacity !== undefined) event.capacity = capacity;

    await event.save();

    res.status(200).json({
      success: true,
      message: "Event updated successfully",
      data: event
    });

  } catch (error) {
    next(error);
  }
};

// DELETE / CANCEL EVENT
const deleteEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found"
      });
    }

    // Cancel the event instead of permanently deleting it
    event.status = "cancelled";
    event.published = false;

    await event.save();

    res.status(200).json({
      success: true,
      message: "Event cancelled successfully",
      data: event
    });

  } catch (error) {
    next(error);
  }
};

module.exports = {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent
};