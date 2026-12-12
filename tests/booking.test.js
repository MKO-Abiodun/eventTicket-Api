const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const { once } = require("node:events");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "booking-test-secret";

const app = require("../app");
const Booking = require("../models/booking.model");
const Event = require("../models/event.model");
const User = require("../models/user.model");

let mongo;
let server;
let baseUrl;

before(async () => {
  mongo = await MongoMemoryReplSet.create({
    replSet: { count: 1 }
  });
  await mongoose.connect(mongo.getUri());
  await Promise.all([Booking.init(), Event.init(), User.init()]);

  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
  if (mongoose.connection.readyState) await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

const clearData = async () => {
  await Promise.all([
    Booking.deleteMany({}),
    Event.deleteMany({}),
    User.deleteMany({})
  ]);
};

const createUser = async (role = "attendee") => {
  const user = await User.create({
    name: `Test ${role}`,
    email: `${role}-${new mongoose.Types.ObjectId()}@example.com`,
    password: "TestPassword123",
    role
  });
  return {
    user,
    token: jwt.sign({ id: user._id }, process.env.JWT_SECRET)
  };
};

const createEvent = async (organiser, capacity, extra = {}) => Event.create({
  title: "Test Event",
  description: "Event for booking tests",
  date: new Date(Date.now() + 24 * 60 * 60 * 1000),
  venue: "Test Venue",
  city: "Test City",
  category: "Testing",
  capacity,
  organiser: organiser._id,
  ...extra
});

const request = async (method, path, { token, body } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  const json = await response.json();
  return { status: response.status, body: json };
};

const book = (token, eventId, seats, extra = {}) =>
  request("POST", "/api/bookings", {
    token,
    body: { eventId: String(eventId), seats, ...extra }
  });

test("booking creation, overselling protection, and retrieval permissions", async (t) => {
  await t.test("requires attendee authentication and rejects invalid quantities", async () => {
    await clearData();
    const attendee = await createUser();
    const organiser = await createUser("organiser");
    const event = await createEvent(organiser.user, 10);

    assert.equal((await book(undefined, event._id, 1)).status, 401);
    assert.equal((await book(attendee.token, event._id, 0)).status, 400);
    assert.equal((await book(attendee.token, event._id, -1)).status, 400);
    assert.equal((await book(attendee.token, new mongoose.Types.ObjectId(), 1)).status, 404);
    assert.equal((await book(attendee.token, "not-an-object-id", 1)).status, 400);
    assert.equal(await Booking.countDocuments(), 0);
    assert.equal((await Event.findById(event._id)).bookedSeats, 0);
  });

  await t.test("reserves seats and ignores client-supplied identity and availability", async () => {
    await clearData();
    const attendee = await createUser();
    const otherAttendee = await createUser();
    const organiser = await createUser("organiser");
    const event = await createEvent(organiser.user, 10);

    const first = await book(attendee.token, event._id, 2, {
      attendee: String(otherAttendee.user._id),
      remainingSeats: 0,
      email: "someone-else@example.com"
    });
    assert.equal(first.status, 201);
    assert.equal(first.body.data.remainingSeats, 8);
    assert.equal(first.body.data.booking.seats, 2);
    assert.match(first.body.data.booking.bookingReference, /^BKG-[A-F0-9]{24}$/);

    const stored = await Booking.findOne({ bookingReference: first.body.data.booking.bookingReference });
    assert.equal(String(stored.attendee), String(attendee.user._id));
    assert.equal(stored.email, undefined);
    assert.equal(stored.remainingSeats, undefined);

    const second = await book(attendee.token, event._id, 3);
    assert.equal(second.status, 201);
    assert.equal(second.body.data.remainingSeats, 5);

    const insufficient = await book(attendee.token, event._id, 6);
    assert.equal(insufficient.status, 409);
    assert.equal((await Event.findById(event._id)).bookedSeats, 5);
    assert.equal(await Booking.countDocuments(), 2);
  });

  await t.test("rejects cancelled and full events without changing seat counts", async () => {
    await clearData();
    const attendee = await createUser();
    const organiser = await createUser("organiser");
    const cancelled = await createEvent(organiser.user, 10, {
      status: "cancelled",
      published: false
    });
    const full = await createEvent(organiser.user, 1, { bookedSeats: 1 });

    assert.equal((await book(attendee.token, cancelled._id, 1)).status, 409);
    assert.equal((await book(attendee.token, full._id, 1)).status, 409);
    assert.equal(await Booking.countDocuments(), 0);
    assert.equal((await Event.findById(cancelled._id)).bookedSeats, 0);
    assert.equal((await Event.findById(full._id)).bookedSeats, 1);
  });

  await t.test("returns the original booking for an idempotency-key replay", async () => {
    await clearData();
    const attendee = await createUser();
    const organiser = await createUser("organiser");
    const event = await createEvent(organiser.user, 5);
    const key = "test-idempotency-key";

    const first = await book(attendee.token, event._id, 2, { idempotencyKey: key });
    const replay = await book(attendee.token, event._id, 2, { idempotencyKey: key });

    assert.equal(first.status, 201);
    assert.equal(replay.status, 200);
    assert.equal(replay.body.data.idempotentReplay, true);
    assert.equal(
      replay.body.data.booking.bookingReference,
      first.body.data.booking.bookingReference
    );
    assert.equal(await Booking.countDocuments(), 1);
    assert.equal((await Event.findById(event._id)).bookedSeats, 2);
    assert.equal((await book(attendee.token, event._id, 1, { idempotencyKey: key })).status, 409);
  });

  await t.test("allows only one simultaneous booking for the final seat", async () => {
    await clearData();
    const organiser = await createUser("organiser");
    const attendeeA = await createUser();
    const attendeeB = await createUser();
    const event = await createEvent(organiser.user, 1);

    const results = await Promise.all([
      book(attendeeA.token, event._id, 1),
      book(attendeeB.token, event._id, 1)
    ]);

    assert.deepEqual(results.map((result) => result.status).sort(), [201, 409]);
    assert.equal((await Event.findById(event._id)).bookedSeats, 1);
    assert.equal(await Booking.countDocuments({ event: event._id }), 1);
  });

  await t.test("replays concurrent requests that share an idempotency key", async () => {
    await clearData();
    const attendee = await createUser();
    const organiser = await createUser("organiser");
    const event = await createEvent(organiser.user, 1);
    const details = { eventId: String(event._id), seats: 1, idempotencyKey: "parallel-key" };

    const results = await Promise.all([
      request("POST", "/api/bookings", { token: attendee.token, body: details }),
      request("POST", "/api/bookings", { token: attendee.token, body: details })
    ]);

    assert.deepEqual(results.map((result) => result.status).sort(), [200, 201]);
    assert.equal(
      results[0].body.data.booking.bookingReference,
      results[1].body.data.booking.bookingReference
    );
    assert.equal((await Event.findById(event._id)).bookedSeats, 1);
    assert.equal(await Booking.countDocuments({ event: event._id }), 1);
  });

  await t.test("rolls back the seat increment when booking persistence fails", async () => {
    await clearData();
    const attendee = await createUser();
    const organiser = await createUser("organiser");
    const event = await createEvent(organiser.user, 4);
    const originalCreate = Booking.create;
    Booking.create = async () => {
      throw new Error("Controlled booking write failure");
    };

    let response;
    try {
      response = await book(attendee.token, event._id, 2);
    } finally {
      Booking.create = originalCreate;
    }

    assert.equal(response.status, 500);
    assert.equal((await Event.findById(event._id)).bookedSeats, 0);
    assert.equal(await Booking.countDocuments(), 0);
  });

  await t.test("scopes booking lists and details by attendee, organiser, and administrator", async () => {
    await clearData();
    const attendee = await createUser();
    const otherAttendee = await createUser();
    const organiser = await createUser("organiser");
    const otherOrganiser = await createUser("organiser");
    const admin = await createUser("administrator");
    const event = await createEvent(organiser.user, 10);
    const otherEvent = await createEvent(otherOrganiser.user, 10);

    const ownBooking = await book(attendee.token, event._id, 2);
    await book(otherAttendee.token, event._id, 1);
    const bookingId = String((await Booking.findOne({
      attendee: attendee.user._id,
      event: event._id
    }))._id);

    const attendeeList = await request("GET", "/api/bookings?page=1&limit=1", {
      token: attendee.token
    });
    assert.equal(attendeeList.status, 200);
    assert.equal(attendeeList.body.pagination.totalRecords, 1);
    assert.equal(attendeeList.body.pagination.page, 1);
    assert.equal(attendeeList.body.pagination.limit, 1);
    assert.equal(attendeeList.body.data.length, 1);
    assert.equal(attendeeList.body.data[0].seats, 2);

    assert.equal((await request("GET", "/api/bookings", { token: otherAttendee.token })).body.pagination.totalRecords, 1);
    assert.equal((await request("GET", `/api/bookings/${bookingId}`, { token: otherAttendee.token })).status, 404);
    assert.equal((await request("GET", `/api/bookings/${bookingId}`, { token: attendee.token })).status, 200);

    const organizerList = await request(
      "GET",
      `/api/bookings/events/${event._id}?page=1&limit=10`,
      { token: organiser.token }
    );
    assert.equal(organizerList.status, 200);
    assert.equal(organizerList.body.pagination.totalRecords, 2);
    assert.equal((await request(
      "GET",
      `/api/bookings/events/${event._id}`,
      { token: otherOrganiser.token }
    )).status, 403);

    const adminList = await request("GET", "/api/bookings?page=1&limit=10", {
      token: admin.token
    });
    assert.equal(adminList.status, 200);
    assert.equal(adminList.body.pagination.totalRecords, 2);
    assert.equal((await request("GET", `/api/bookings/${bookingId}`, { token: admin.token })).status, 200);
    assert.equal((await request("GET", "/api/bookings", { token: organiser.token })).status, 403);

    const invalidPage = await request("GET", "/api/bookings?page=0", { token: attendee.token });
    const invalidLimit = await request("GET", "/api/bookings?limit=101", { token: attendee.token });
    assert.equal(invalidPage.status, 400);
    assert.equal(invalidLimit.status, 400);
    assert.equal((await request("GET", "/api/bookings/not-an-id", { token: attendee.token })).status, 400);
    assert.equal((await request(
      "GET",
      `/api/bookings/${new mongoose.Types.ObjectId()}`,
      { token: attendee.token }
    )).status, 404);
    assert.equal(ownBooking.status, 201);
    assert.equal("attendee" in attendeeList.body.data[0], false);
    assert.equal("email" in attendeeList.body.data[0], false);
    assert.equal("organiser" in attendeeList.body.data[0].event, false);
  });
});
