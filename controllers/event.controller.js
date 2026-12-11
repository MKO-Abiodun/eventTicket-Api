
const Event = require("../models/event.model");

// Escape special regex characters
const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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

// GET ALL PUBLIC EVENTS WITH SEARCH, FILTERING, SORTING & PAGINATION
const getAllEvents = async (req, res, next) => {
  try {
    const {
      search,
      category,
      city,
      venue,
      startDate,
      endDate,
      sort,
      page = 1,
      limit = 10
    } = req.query;

    // Build filter query
    const query = {
      published: true,
      status: "scheduled"
    };

    // Search by title or description
    if (search) {
      const keyword = escapeRegex(search);

      query.$or = [
        { title: { $regex: keyword, $options: "i" } },
        { description: { $regex: keyword, $options: "i" } }
      ];
    }

    // Filter by category
    if (category) {
      query.category = {
        $regex: `^${escapeRegex(category)}$`,
        $options: "i"
      };
    }

    // Filter by city
    if (city) {
      query.city = {
        $regex: escapeRegex(city),
        $options: "i"
      };
    }

    // Filter by venue
    if (venue) {
      query.venue = {
        $regex: escapeRegex(venue),
        $options: "i"
      };
    }

    // Date range filtering
    if (startDate || endDate) {
      query.date = {};

      if (startDate) {
        const start = new Date(startDate);

        if (isNaN(start.getTime())) {
          return res.status(400).json({
            success: false,
            message: "Invalid startDate"
          });
        }

        query.date.$gte = start;
      }

      if (endDate) {
        const end = new Date(endDate);

        if (isNaN(end.getTime())) {
          return res.status(400).json({
            success: false,
            message: "Invalid endDate"
          });
        }

        // Include the entire end date when YYYY-MM-DD is supplied
        if (/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
          end.setUTCHours(23, 59, 59, 999);
        }

        query.date.$lte = end;
      }

      if (
        query.date.$gte &&
        query.date.$lte &&
        query.date.$gte > query.date.$lte
      ) {
        return res.status(400).json({
          success: false,
          message: "startDate cannot be later than endDate"
        });
      }
    }

    // Sorting
    let sortOption = { date: 1 };

    switch (sort) {
      case "date":
        sortOption = { date: 1 };
        break;

      case "-date":
        sortOption = { date: -1 };
        break;

      case "title":
        sortOption = { title: 1 };
        break;

      case "-title":
        sortOption = { title: -1 };
        break;

      case "newest":
        sortOption = { createdAt: -1 };
        break;

      case "oldest":
        sortOption = { createdAt: 1 };
        break;
    }

    // Pagination
    const currentPage = Math.max(
      1,
      parseInt(page, 10) || 1
    );

    const perPage = Math.min(
      100,
      Math.max(1, parseInt(limit, 10) || 10)
    );

    const skip = (currentPage - 1) * perPage;

    // Fetch events and total count
    const [events, totalEvents] = await Promise.all([
      Event.find(query)
        .sort(sortOption)
        .skip(skip)
        .limit(perPage),

      Event.countDocuments(query)
    ]);

    // Response
    res.status(200).json({
      success: true,
      count: events.length,

      pagination: {
        totalEvents,
        currentPage,
        totalPages: Math.ceil(totalEvents / perPage),
        limit: perPage,
        hasNextPage: currentPage * perPage < totalEvents,
        hasPrevPage: currentPage > 1
      },

      filters: {
        search: search || null,
        category: category || null,
        city: city || null,
        venue: venue || null,
        startDate: startDate || null,
        endDate: endDate || null,
        sort: sort || "date"
      },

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

    // Cancel event instead of permanently deleting it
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
