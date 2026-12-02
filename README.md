# EventHive – Event & Ticket Booking API

A scalable, modular backend platform for managing community events, ticket reservations with seat-count inventory, and role-based event organization.

## 🔗 Important Links

| Item | Link |
|---|---|
| **Live Deployment** | https://eventhive-eight-psi.vercel.app |
| **GitHub Repository** | https://github.com/yourusername/eventhive-api *(replace with your repo link)* |
| **Interview Video** | https://youtu.be/... *(replace with your video link)* |

Base URL for all endpoints: `https://eventhive-eight-psi.vercel.app/api/v1`

## 🔑 Demo Users (for testing)

Log in with these accounts using `POST /api/v1/auth/login` to get a JWT token.

| Role | Email | Password |
|---|---|---|
| Organizer | `organizer@eventhive.com` | `Organizer@123` |
| Attendee | `attendee@eventhive.com` | `Attendee@123` |

Send the returned token on protected endpoints as `Authorization: Bearer <token>` (the raw token without `Bearer` is also accepted).

## 📖 Project Overview

EventHive lets organizers publish events and attendees browse them and book tickets. Seat inventory is tracked per event, and every booking, cancellation, update and deletion keeps the seat counts consistent using database transactions and row locking.

**Roles**

- **attendee**: register and log in, browse and search events, book tickets, view own bookings, cancel own bookings.
- **organizer**: everything an attendee can do (except booking their own events, which returns 403), plus create, update and delete their own events.

## 🛠️ Tech Stack

- Node.js (LTS) + TypeScript (`strict: true`)
- Express 5.x, feature-based layered architecture (route → controller → service)
- PostgreSQL (hosted on Neon) using the native `pg` driver (no ORM), parameterized queries only
- JWT authentication (`jsonwebtoken`), password hashing (`bcryptjs`, 10 salt rounds)
- Zod for request validation, centralized error handling with a custom `AppError`
- `tsup` for the build, deployed on Vercel

## 📂 Project Structure

```
├── README.md
├── package.json
├── tsconfig.json
├── tsup.config.ts
├── vercel.json
├── .env.example
└── src/
    ├── app.ts
    ├── server.ts
    ├── config/
    │   ├── db.ts
    │   └── env.ts
    ├── middleware/
    │   ├── auth.middleware.ts
    │   ├── error.middleware.ts
    │   └── validate.middleware.ts
    ├── types/
    │   ├── index.ts
    │   └── express.d.ts
    ├── utils/
    │   ├── AppError.ts
    │   ├── sendResponse.ts
    │   ├── withTransaction.ts
    │   └── common.validation.ts
    └── modules/
        ├── auth/      (route, controller, service, validation)
        ├── event/     (route, controller, service, validation)
        └── booking/   (route, controller, service, validation)
```

## 🗄️ Database Schema

Tables are created automatically on the first request/startup. Constraints are enforced at the database level (`CHECK`, `UNIQUE`, `NOT NULL`, foreign keys).

- **users**: `id`, `name`, `email` (unique), `password` (hashed), `role` (`attendee` | `organizer`, default `attendee`), `created_at`, `updated_at`
- **events**: `id`, `title`, `description`, `category`, `date`, `location`, `total_seats` (> 0), `available_seats` (0 ≤ value ≤ total_seats), `price` (≥ 0, `NUMERIC(10,2)`), `organizer_id` (FK → users), `created_at`, `updated_at`
- **bookings**: `id`, `event_id` (FK → events, `ON DELETE CASCADE`), `attendee_id` (FK → users), `tickets_booked` (> 0), `total_price` (`NUMERIC(12,2)`), `status` (`confirmed` | `cancelled`, default `confirmed`), `created_at`, `updated_at`

## ⚙️ Setup Instructions

### 1. Clone and install

```bash
git clone https://github.com/yourusername/eventhive-api.git
cd eventhive-api
npm install
```

### 2. Environment variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (Neon) |
| `JWT_SECRET` | Long random secret used to sign JWTs |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `7d` |
| `PORT` | Local server port, e.g. `5000` |

### 3. Run

```bash
npm run dev          # development with auto-reload
npm run build        # build to dist/
npm start            # run the production build
```

### 4. Deploy to Vercel

```bash
npm run build
npm i -g vercel
vercel login
vercel --prod
```

Add `DATABASE_URL`, `JWT_SECRET` and `JWT_EXPIRES_IN` in the Vercel project's Environment Variables, then redeploy.

## 🔐 Authentication

- JWT payload: `{ "id": <user id>, "role": "<role>" }`
- Protected endpoints expect `Authorization: Bearer <JWT_TOKEN>` or `Authorization: <JWT_TOKEN>`
- Missing, malformed, expired or invalid token → `401`
- Valid token but wrong role → `403`

## 🌐 API Documentation

### Response format

**Success**

```json
{
  "success": true,
  "message": "Operation description",
  "data": {}
}
```

**Error**

```json
{
  "success": false,
  "message": "Validation Error",
  "errors": [{ "field": "tickets_booked", "message": "Must be at least 1" }]
}
```

Business-rule failures return a clear `message`; the `errors` array is optional for them.

### Endpoint summary

| # | Method | Endpoint | Access |
|---|---|---|---|
| 1 | POST | `/api/v1/auth/signup` | Public |
| 2 | POST | `/api/v1/auth/login` | Public |
| 3 | POST | `/api/v1/events` | Organizer |
| 4 | GET | `/api/v1/events` (optional `?search=`) | Public |
| 5 | GET | `/api/v1/events/:id` | Public |
| 6 | PATCH | `/api/v1/events/:id` | Organizer (owner only) |
| 7 | DELETE | `/api/v1/events/:id` | Organizer (owner only) |
| 8 | POST | `/api/v1/bookings` | Any authenticated user |
| 9 | GET | `/api/v1/bookings` | Any authenticated user |
| 10 | PATCH | `/api/v1/bookings/:id/cancel` | Booking owner |

---

### 1. User Registration

`POST /api/v1/auth/signup` · Public

`role` is optional (defaults to `attendee`); only `attendee` and `organizer` are accepted.

**Request body**

```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

**201 Created**

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "role": "organizer",
    "created_at": "2026-11-15T09:00:00.000Z",
    "updated_at": "2026-11-15T09:00:00.000Z"
  }
}
```

**Errors:** `400` validation failure · `409` email already registered

---

### 2. User Login

`POST /api/v1/auth/login` · Public

**Request body**

```json
{
  "email": "sarah@eventhive.com",
  "password": "securePassword123"
}
```

**200 OK**

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com",
      "role": "organizer"
    }
  }
}
```

**Errors:** `400` validation failure · `401` invalid email or password (same message for both cases)

---

### 3. Create Event

`POST /api/v1/events` · Organizer only · `Authorization` header required

`organizer_id` is taken from the JWT (`req.user.id`), never from the body. `available_seats` is initialized to `total_seats`.

**Request body**

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.00
}
```

**201 Created**

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

**Errors:** `400` validation failure · `401` missing/invalid token · `403` caller is not an organizer

---

### 4. Get All Events

`GET /api/v1/events` or `GET /api/v1/events?search=TypeScript` · Public

- `search` (optional): case-insensitive partial match (`ILIKE`) on `title` or `description`.
- Without `search`, all events are returned newest first (`created_at` descending).
- An empty result returns `200` with `"data": []`.

**200 OK**

```json
{
  "success": true,
  "message": "Events retrieved successfully",
  "data": [
    {
      "id": 1,
      "title": "TypeScript Advanced Architecture",
      "description": "Deep dive into enterprise TS patterns and modular design.",
      "category": "tech",
      "date": "2026-12-10T10:00:00.000Z",
      "location": "Dhaka Tech Hub",
      "total_seats": 50,
      "available_seats": 50,
      "price": "1500.00",
      "organizer_id": 1,
      "created_at": "2026-11-15T10:30:00.000Z",
      "updated_at": "2026-11-15T10:30:00.000Z"
    }
  ]
}
```

---

### 5. Get Single Event

`GET /api/v1/events/:id` · Public

**200 OK**

```json
{
  "success": true,
  "message": "Event retrieved successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "organizer": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@eventhive.com"
    },
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

**Errors:** `400` invalid id · `404` event not found

---

### 6. Update Event

`PATCH /api/v1/events/:id` · Organizer who created the event · `Authorization` header required

Updatable fields: `title`, `description`, `category`, `date`, `location`, `total_seats`, `price` (at least one required). Only the fields sent are changed.

**Seat adjustment rule:** when `total_seats` is updated, `available_seats = new_total_seats - tickets_sold` (sum of confirmed bookings). If the result would be negative, the request is rejected with `400`. If `total_seats` is not sent, `available_seats` is unchanged. Changing `price` only affects future bookings.

**Request body**

```json
{
  "title": "TypeScript Masterclass",
  "total_seats": 60
}
```

**200 OK**

```json
{
  "success": true,
  "message": "Event updated successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Masterclass",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 60,
    "available_seats": 60,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T11:00:00.000Z"
  }
}
```

**Errors:** `400` validation failure / empty body / `total_seats` below tickets sold · `401` · `403` not the owner · `404` event not found

---

### 7. Delete Event

`DELETE /api/v1/events/:id` · Organizer who created the event · `Authorization` header required

Deletion is blocked if the event has any `confirmed` bookings. Remaining `cancelled` bookings are removed with the event (cascade delete).

**200 OK**

```json
{
  "success": true,
  "message": "Event deleted successfully",
  "data": null
}
```

**Errors:** `400` event has confirmed bookings · `401` · `403` not the owner · `404` event not found

---

### 8. Book Event Tickets

`POST /api/v1/bookings` · Any authenticated user · `Authorization` header required

**Request body**

```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```

**Business rules (checked in this order)**

1. Event not found → `404`
2. Event's organizer is the caller → `403` (organizers cannot book their own events)
3. Event date already passed → `400`
4. `available_seats < tickets_booked` → `400` (insufficient seats)
5. `total_price = event.price × tickets_booked`; `available_seats` is decremented and the booking is saved as `confirmed` (in one transaction)

**201 Created**

```json
{
  "success": true,
  "message": "Tickets booked successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "confirmed",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T11:15:00.000Z"
  }
}
```

**Errors:** `400` validation failure / insufficient seats / event already passed · `401` · `403` organizer booking own event · `404` event not found

---

### 9. Get User Bookings

`GET /api/v1/bookings` · Any authenticated user · `Authorization` header required

Returns only the caller's bookings, newest first. An empty list returns `200` with `"data": []`.

**200 OK**

```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "TypeScript Masterclass",
        "date": "2026-12-10T10:00:00.000Z",
        "location": "Dhaka Tech Hub"
      },
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2026-11-15T11:15:00.000Z"
    }
  ]
}
```

**Errors:** `401` missing/invalid token

---

### 10. Cancel Booking

`PATCH /api/v1/bookings/:id/cancel` · Owner of the booking · `Authorization` header required

**Business rules (checked in this order)**

1. Booking not found → `404`; booking belongs to another user → `403`
2. Already cancelled → `409`
3. Event date already passed → `400`
4. Status is set to `cancelled` and `tickets_booked` is added back to the event's `available_seats`

**200 OK**

```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "cancelled",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T12:00:00.000Z"
  }
}
```

**Errors:** `400` invalid id / event already passed · `401` · `403` booking belongs to another user · `404` booking not found · `409` already cancelled

---

## 🚨 HTTP Status Codes

| Code | Meaning |
|---|---|
| 200 | Successful GET, PATCH, DELETE |
| 201 | Successful POST that created a resource |
| 400 | Validation failure, insufficient seats, event already passed, `total_seats` below tickets sold, deletion blocked by confirmed bookings |
| 401 | Missing, expired or invalid JWT |
| 403 | Insufficient role, organizer booking own event, or accessing another user's resource |
| 404 | Event, booking or route not found |
| 409 | Duplicate email, or cancelling an already cancelled booking |
| 500 | Unexpected server or database failure |

Stack traces and raw SQL errors are never exposed in responses.

## 👤 Author

Md. Sayed Islam Rifat
