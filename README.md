# Event Ticketing API

A Node.js/Express REST API backed by MongoDB and Mongoose. It supports account management, event discovery, and seat bookings designed to prevent overselling.

## Setup

Requirements: Node.js, npm, and a MongoDB replica set (transactions are required for booking).

```sh
npm install
npm run dev       # development
npm start         # normal start
```

Create a root `.env` file:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/event-ticketing?replicaSet=rs0
JWT_SECRET=use-a-long-random-secret
JWT_EXPIRES_IN=1d
PORT=process.env.PORT
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=use-a-strong-password
```

`MONGODB_URI` and `JWT_SECRET` are required for normal operation. `PORT` defaults to `5000`; token lifetime defaults to `1d`. Keep `.env` private. Create or promote the first administrator with:

```sh
node scripts/seedAdmin.js
```

## API

All endpoints use JSON and are mounted under `/api`.

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/auth/register` | Public | Register an attendee |
| `POST` | `/auth/login` | Public | Log in and receive a JWT |
| `GET` | `/auth/me` | Authenticated | Get your profile |
| `PATCH` | `/auth/me` | Authenticated | Update your name/email |
| `GET` | `/admin/users` | Administrator | Paginated user list |
| `PATCH` | `/admin/users/:id/role` | Administrator | Change another user's role |
| `GET` | `/events` | Public | Search and browse published events |
| `GET` | `/events/:id` | Public | Get a published event |
| `POST` | `/events` | Organiser/admin | Create an event |
| `PUT` | `/events/:id` | Event organiser/admin | Update an event |
| `DELETE` | `/events/:id` | Event organiser/admin | Cancel an event |
| `POST` | `/bookings` | Attendee | Reserve seats |
| `GET` | `/bookings` | Attendee/admin | List own bookings or all bookings |
| `GET` | `/bookings/:id` | Attendee/organiser/admin | Get an authorized booking |
| `GET` | `/bookings/events/:eventId` | Event organiser/admin | List bookings for an event |

Protected requests require `Authorization: Bearer <token>`. Public registration always creates an `attendee`; roles are `attendee`, `organiser`, and `administrator`.

### Creating a booking

```http
POST /api/bookings
Authorization: Bearer <attendee-token>
Content-Type: application/json
```

```json
{
  "eventId": "64f000000000000000000001",
  "seats": 2,
  "idempotencyKey": "client-generated-unique-key"
}
```

Seats must be a positive integer. The attendee is taken from the token; client-supplied identity and remaining-seat values are not used. Only published, scheduled, future events can be booked. A successful response includes the booking reference, event details, seat count, booking date, and remaining seats.

Seat availability is conditionally updated inside a MongoDB transaction together with the booking record. Insufficient capacity or a closed event returns `409`; a missing event returns `404`; invalid input returns `400`. Reusing an idempotency key with the same attendee and request returns the original booking (`200`); using it for a different request returns `409`.

If the database has the previous sparse idempotency index, run `node scripts/migrateBookingIdempotencyIndex.js` once before deployment.

### Booking retrieval

- Attendees see only their own booking list and details.
- Organisers can list bookings only for events they own.
- Administrators can list all bookings and access booking details.
- Lists accept `page` (default `1`) and `limit` (default `10`, maximum `100`). Invalid values return `400`.
- Responses omit attendee email and other unnecessary personal data.

No booking-cancellation endpoint is implemented.

## Event discovery

`GET /api/events` supports `search` (title/description), `category`, `city`, `venue`, `startDate`, `endDate`, `sort`, `page`, and `limit`. Sort values are `date`, `-date`, `title`, `-title`, `newest`, and `oldest`. Results include pagination and applied-filter metadata.

Event deletion is a soft cancellation: the event is marked `cancelled` and unpublished.

## Data and errors

- User passwords are hashed with bcrypt. JWT authentication reloads the account and current role from MongoDB.
- Events track `capacity` and `bookedSeats`; the `remainingSeats` virtual is calculated from those values.
- Booking/event seat updates use transactions. MongoDB must run as a replica set or sharded cluster; a standalone server does not support the required transactions.
- Joi validates request bodies and booking pagination. Common responses use `{ "success": false, "message": "..." }`; validation errors may include an `errors` array.
- Authentication attempts are limited to 10 requests per IP per 15 minutes (disabled when `NODE_ENV=test`).
- Helmet, CORS, and request logging are enabled. Configure an explicit CORS origin policy before production deployment.

## Development

The project uses CommonJS. `npm test` runs the automated test suite. Booking integration tests use an in-memory MongoDB replica set.
