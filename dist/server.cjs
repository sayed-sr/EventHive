
      import { createRequire } from 'module';
      const require = createRequire(import.meta.url);
    
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/server.ts
var server_exports = {};
__export(server_exports, {
  default: () => server_default
});
module.exports = __toCommonJS(server_exports);

// src/app.ts
var import_cors = __toESM(require("cors"), 1);
var import_express4 = __toESM(require("express"), 1);

// src/config/db.ts
var import_pg = require("pg");

// src/config/env.ts
var import_dotenv = __toESM(require("dotenv"), 1);
var import_path = __toESM(require("path"), 1);
import_dotenv.default.config({ path: import_path.default.join(process.cwd(), ".env"), quiet: true });
var required = (name) => {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value.trim();
};
var env = {
  port: Number(process.env.PORT) || 5e3,
  databaseUrl: required("DATABASE_URL"),
  jwtSecret: required("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || "7d"
};

// src/config/db.ts
var pool = new import_pg.Pool({
  connectionString: env.databaseUrl,
  max: 5
});
pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err.message);
});
var createTables = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'attendee'
        CHECK (role IN ('attendee', 'organizer')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS events (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT NOT NULL,
      category VARCHAR(100) NOT NULL,
      date TIMESTAMPTZ NOT NULL,
      location VARCHAR(255) NOT NULL,
      total_seats INT NOT NULL CHECK (total_seats > 0),
      available_seats INT NOT NULL,
      price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
      organizer_id INT NOT NULL REFERENCES users(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK (available_seats >= 0 AND available_seats <= total_seats)
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id SERIAL PRIMARY KEY,
      event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      attendee_id INT NOT NULL REFERENCES users(id),
      tickets_booked INT NOT NULL CHECK (tickets_booked > 0),
      total_price NUMERIC(12, 2) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'confirmed'
        CHECK (status IN ('confirmed', 'cancelled')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_bookings_attendee ON bookings(attendee_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_event ON bookings(event_id);
    CREATE INDEX IF NOT EXISTS idx_events_organizer ON events(organizer_id);
  `);
};
var initPromise = null;
var initDB = () => {
  if (!initPromise) {
    initPromise = createTables().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
};

// src/utils/AppError.ts
var AppError = class extends Error {
  statusCode;
  errors;
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    Error.captureStackTrace?.(this, this.constructor);
  }
};

// src/middleware/error.middleware.ts
var errorHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...err.errors ? { errors: err.errors } : {}
    });
  }
  if (typeof err === "object" && err !== null) {
    const e = err;
    if (e.type === "entity.parse.failed") {
      return res.status(400).json({ success: false, message: "Invalid JSON in request body" });
    }
    if (e.code === "23505") {
      return res.status(409).json({ success: false, message: "Resource already exists" });
    }
    if (["23503", "23514", "22P02", "22003", "22007", "22008"].includes(e.code ?? "")) {
      return res.status(400).json({ success: false, message: "Invalid request data" });
    }
  }
  console.error(err);
  res.status(500).json({ success: false, message: "Internal Server Error" });
};
var error_middleware_default = errorHandler;

// src/modules/auth/auth.route.ts
var import_express = require("express");

// src/middleware/validate.middleware.ts
var validate = (schema, source = "body") => (req, _res, next) => {
  const input = source === "body" ? req.body ?? {} : req[source];
  const result = schema.safeParse(input);
  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      field: issue.path.map(String).join(".") || source,
      message: issue.message
    }));
    throw new AppError(400, "Validation Error", errors);
  }
  if (source === "body") {
    req.body = result.data;
  }
  next();
};
var validate_middleware_default = validate;

// src/utils/sendResponse.ts
var sendResponse = (res, payload) => {
  res.status(payload.statusCode).json({
    success: true,
    message: payload.message,
    data: payload.data
  });
};
var sendResponse_default = sendResponse;

// src/modules/auth/auth.service.ts
var import_bcryptjs = __toESM(require("bcryptjs"), 1);
var import_jsonwebtoken = __toESM(require("jsonwebtoken"), 1);
var SALT_ROUNDS = 10;
var signupUser = async (payload) => {
  const { name, email, password, role = "attendee" } = payload;
  const existing = await pool.query(`SELECT id FROM users WHERE email = $1`, [email]);
  if (existing.rowCount && existing.rowCount > 0) {
    throw new AppError(409, "Email already registered");
  }
  const hashedPassword = await import_bcryptjs.default.hash(password, SALT_ROUNDS);
  try {
    const result = await pool.query(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, created_at, updated_at`,
      [name, email, hashedPassword, role]
    );
    return result.rows[0];
  } catch (error) {
    if (error?.code === "23505") {
      throw new AppError(409, "Email already registered");
    }
    throw error;
  }
};
var loginUser = async (payload) => {
  const { email, password } = payload;
  const result = await pool.query(
    `SELECT id, name, email, password, role FROM users WHERE email = $1`,
    [email]
  );
  const user = result.rows[0];
  if (!user) {
    throw new AppError(401, "Invalid email or password");
  }
  const matched = await import_bcryptjs.default.compare(password, user.password);
  if (!matched) {
    throw new AppError(401, "Invalid email or password");
  }
  const token = import_jsonwebtoken.default.sign({ id: user.id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn
  });
  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  };
};
var authService = {
  signupUser,
  loginUser
};

// src/modules/auth/auth.controller.ts
var signup = async (req, res) => {
  const result = await authService.signupUser(req.body);
  sendResponse_default(res, {
    statusCode: 201,
    message: "User registered successfully",
    data: result
  });
};
var login = async (req, res) => {
  const result = await authService.loginUser(req.body);
  sendResponse_default(res, {
    statusCode: 200,
    message: "Login successful",
    data: result
  });
};
var authController = {
  signup,
  login
};

// src/modules/auth/auth.validation.ts
var import_zod = require("zod");
var signupSchema = import_zod.z.object({
  name: import_zod.z.string().trim().min(1, "Name is required"),
  email: import_zod.z.string().trim().toLowerCase().email("Must be a valid email"),
  password: import_zod.z.string().min(6, "Must be at least 6 characters"),
  role: import_zod.z.enum(["attendee", "organizer"]).optional()
});
var loginSchema = import_zod.z.object({
  email: import_zod.z.string().trim().toLowerCase().email("Must be a valid email"),
  password: import_zod.z.string().min(1, "Password is required")
});

// src/modules/auth/auth.route.ts
var router = (0, import_express.Router)();
router.post("/signup", validate_middleware_default(signupSchema), authController.signup);
router.post("/login", validate_middleware_default(loginSchema), authController.login);
var authRoute = router;

// src/modules/booking/booking.route.ts
var import_express2 = require("express");

// src/middleware/auth.middleware.ts
var import_jsonwebtoken2 = __toESM(require("jsonwebtoken"), 1);

// src/types/index.ts
var USER_ROLE = {
  attendee: "attendee",
  organizer: "organizer"
};
var ROLES = Object.values(USER_ROLE);

// src/middleware/auth.middleware.ts
var auth = (...roles) => {
  return (req, _res, next) => {
    const header = req.headers.authorization;
    if (!header) {
      throw new AppError(401, "Unauthorized: token is missing");
    }
    const token = header.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      throw new AppError(401, "Unauthorized: token is missing");
    }
    let decoded;
    try {
      decoded = import_jsonwebtoken2.default.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
    } catch {
      throw new AppError(401, "Unauthorized: invalid or expired token");
    }
    if (typeof decoded === "string" || typeof decoded.id !== "number" || !ROLES.includes(decoded.role)) {
      throw new AppError(401, "Unauthorized: invalid token payload");
    }
    if (roles.length && !roles.includes(decoded.role)) {
      throw new AppError(403, "Forbidden: you do not have permission to perform this action");
    }
    req.user = { id: decoded.id, role: decoded.role };
    next();
  };
};
var auth_middleware_default = auth;

// src/utils/common.validation.ts
var import_zod2 = require("zod");
var MAX_INT = 2147483647;
var idParamSchema = import_zod2.z.object({
  id: import_zod2.z.string().regex(/^[1-9]\d*$/, "Must be a positive integer").refine((v) => Number(v) <= MAX_INT, "Id is too large")
});

// src/utils/withTransaction.ts
var withTransaction = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => void 0);
    throw error;
  } finally {
    client.release();
  }
};

// src/modules/booking/booking.service.ts
var BOOKING_COLUMNS = `id, event_id, attendee_id, tickets_booked, total_price,
  status, created_at, updated_at`;
var createBookingIntoDB = (userId, payload) => withTransaction(async (client) => {
  const { event_id, tickets_booked } = payload;
  const found = await client.query(
    `SELECT id, organizer_id, date, available_seats FROM events WHERE id = $1 FOR UPDATE`,
    [event_id]
  );
  const event = found.rows[0];
  if (!event) {
    throw new AppError(404, "Event not found");
  }
  if (event.organizer_id === userId) {
    throw new AppError(403, "Organizers cannot book tickets for their own events");
  }
  if (new Date(event.date).getTime() <= Date.now()) {
    throw new AppError(400, "This event has already passed");
  }
  if (event.available_seats < tickets_booked) {
    throw new AppError(400, "Insufficient available seats for this event");
  }
  await client.query(
    `UPDATE events
       SET available_seats = available_seats - $1, updated_at = NOW()
       WHERE id = $2`,
    [tickets_booked, event_id]
  );
  const inserted = await client.query(
    `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
       SELECT e.id, $2::int, $3::int, e.price * $3::int, 'confirmed'
       FROM events e WHERE e.id = $1::int
       RETURNING ${BOOKING_COLUMNS}`,
    [event_id, userId, tickets_booked]
  );
  return inserted.rows[0];
});
var getUserBookingsFromDB = async (userId) => {
  const result = await pool.query(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id AS event_id, e.title AS event_title,
            e.date AS event_date, e.location AS event_location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [userId]
  );
  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at
  }));
};
var cancelBookingIntoDB = (bookingId, userId) => withTransaction(async (client) => {
  const foundBooking = await client.query(
    `SELECT id, event_id, attendee_id, tickets_booked, status
       FROM bookings WHERE id = $1 FOR UPDATE`,
    [bookingId]
  );
  const booking = foundBooking.rows[0];
  if (!booking) {
    throw new AppError(404, "Booking not found");
  }
  if (booking.attendee_id !== userId) {
    throw new AppError(403, "Forbidden: this booking belongs to another user");
  }
  if (booking.status === "cancelled") {
    throw new AppError(409, "Booking is already cancelled");
  }
  const foundEvent = await client.query(
    `SELECT id, date FROM events WHERE id = $1 FOR UPDATE`,
    [booking.event_id]
  );
  const event = foundEvent.rows[0];
  if (new Date(event.date).getTime() <= Date.now()) {
    throw new AppError(400, "Cannot cancel a booking after the event has started");
  }
  const updated = await client.query(
    `UPDATE bookings SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1
       RETURNING ${BOOKING_COLUMNS}`,
    [bookingId]
  );
  await client.query(
    `UPDATE events
       SET available_seats = available_seats + $1, updated_at = NOW()
       WHERE id = $2`,
    [booking.tickets_booked, booking.event_id]
  );
  return updated.rows[0];
});
var bookingService = {
  createBookingIntoDB,
  getUserBookingsFromDB,
  cancelBookingIntoDB
};

// src/modules/booking/booking.controller.ts
var createBooking = async (req, res) => {
  const result = await bookingService.createBookingIntoDB(req.user.id, req.body);
  sendResponse_default(res, {
    statusCode: 201,
    message: "Tickets booked successfully",
    data: result
  });
};
var getUserBookings = async (req, res) => {
  const result = await bookingService.getUserBookingsFromDB(req.user.id);
  sendResponse_default(res, {
    statusCode: 200,
    message: "Bookings retrieved successfully",
    data: result
  });
};
var cancelBooking = async (req, res) => {
  const result = await bookingService.cancelBookingIntoDB(
    Number(req.params.id),
    req.user.id
  );
  sendResponse_default(res, {
    statusCode: 200,
    message: "Booking cancelled successfully",
    data: result
  });
};
var bookingController = {
  createBooking,
  getUserBookings,
  cancelBooking
};

// src/modules/booking/booking.validation.ts
var import_zod3 = require("zod");
var createBookingSchema = import_zod3.z.object({
  event_id: import_zod3.z.number().int("Must be an integer").min(1, "Must be at least 1").max(MAX_INT, "Value is too large"),
  tickets_booked: import_zod3.z.number().int("Must be an integer").min(1, "Must be at least 1").max(MAX_INT, "Value is too large")
});

// src/modules/booking/booking.route.ts
var router2 = (0, import_express2.Router)();
router2.post("/", auth_middleware_default(), validate_middleware_default(createBookingSchema), bookingController.createBooking);
router2.get("/", auth_middleware_default(), bookingController.getUserBookings);
router2.patch(
  "/:id/cancel",
  auth_middleware_default(),
  validate_middleware_default(idParamSchema, "params"),
  bookingController.cancelBooking
);
var bookingRoute = router2;

// src/modules/event/event.route.ts
var import_express3 = require("express");

// src/modules/event/event.service.ts
var EVENT_COLUMNS = `id, title, description, category, date, location,
  total_seats, available_seats, price, organizer_id, created_at, updated_at`;
var UPDATABLE_FIELDS = [
  "title",
  "description",
  "category",
  "date",
  "location",
  "total_seats",
  "price"
];
var escapeLike = (value) => value.replace(/[\\%_]/g, "\\$&");
var createEventIntoDB = async (organizerId, payload) => {
  const { title, description, category, date, location, total_seats, price } = payload;
  const result = await pool.query(
    `INSERT INTO events
       (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING ${EVENT_COLUMNS}`,
    [title, description, category, date, location, total_seats, price, organizerId]
  );
  return result.rows[0];
};
var getAllEventsFromDB = async (search) => {
  if (search) {
    const pattern = `%${escapeLike(search)}%`;
    const result2 = await pool.query(
      `SELECT ${EVENT_COLUMNS} FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC, id DESC`,
      [pattern]
    );
    return result2.rows;
  }
  const result = await pool.query(
    `SELECT ${EVENT_COLUMNS} FROM events ORDER BY created_at DESC, id DESC`
  );
  return result.rows;
};
var getSingleEventFromDB = async (id) => {
  const result = await pool.query(
    `SELECT e.id, e.title, e.description, e.category, e.date, e.location,
            e.total_seats, e.available_seats, e.price, e.organizer_id,
            e.created_at, e.updated_at,
            u.name AS organizer_name, u.email AS organizer_email
     FROM events e
     JOIN users u ON u.id = e.organizer_id
     WHERE e.id = $1`,
    [id]
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError(404, "Event not found");
  }
  const { organizer_name, organizer_email, created_at, updated_at, ...event } = row;
  return {
    ...event,
    organizer: {
      id: row.organizer_id,
      name: organizer_name,
      email: organizer_email
    },
    created_at,
    updated_at
  };
};
var updateEventIntoDB = (id, userId, payload) => withTransaction(async (client) => {
  const found = await client.query(
    `SELECT id, organizer_id FROM events WHERE id = $1 FOR UPDATE`,
    [id]
  );
  const event = found.rows[0];
  if (!event) {
    throw new AppError(404, "Event not found");
  }
  if (event.organizer_id !== userId) {
    throw new AppError(403, "Forbidden: you can only modify your own events");
  }
  const sets = [];
  const values = [];
  for (const field of UPDATABLE_FIELDS) {
    const value = payload[field];
    if (value !== void 0) {
      values.push(value);
      sets.push(`${field} = $${values.length}`);
    }
  }
  if (payload.total_seats !== void 0) {
    const soldResult = await client.query(
      `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
         FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
      [id]
    );
    const available = payload.total_seats - soldResult.rows[0].sold;
    if (available < 0) {
      throw new AppError(400, "total_seats cannot be lower than the tickets already sold");
    }
    values.push(available);
    sets.push(`available_seats = $${values.length}`);
  }
  sets.push("updated_at = NOW()");
  values.push(id);
  const updated = await client.query(
    `UPDATE events SET ${sets.join(", ")}
       WHERE id = $${values.length}
       RETURNING ${EVENT_COLUMNS}`,
    values
  );
  return updated.rows[0];
});
var deleteEventFromDB = (id, userId) => withTransaction(async (client) => {
  const found = await client.query(
    `SELECT id, organizer_id FROM events WHERE id = $1 FOR UPDATE`,
    [id]
  );
  const event = found.rows[0];
  if (!event) {
    throw new AppError(404, "Event not found");
  }
  if (event.organizer_id !== userId) {
    throw new AppError(403, "Forbidden: you can only delete your own events");
  }
  const confirmed = await client.query(
    `SELECT 1 FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1`,
    [id]
  );
  if (confirmed.rowCount && confirmed.rowCount > 0) {
    throw new AppError(400, "Cannot delete an event that has confirmed bookings");
  }
  await client.query(`DELETE FROM events WHERE id = $1`, [id]);
  return null;
});
var eventService = {
  createEventIntoDB,
  getAllEventsFromDB,
  getSingleEventFromDB,
  updateEventIntoDB,
  deleteEventFromDB
};

// src/modules/event/event.controller.ts
var createEvent = async (req, res) => {
  const result = await eventService.createEventIntoDB(req.user.id, req.body);
  sendResponse_default(res, {
    statusCode: 201,
    message: "Event created successfully",
    data: result
  });
};
var getAllEvents = async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const result = await eventService.getAllEventsFromDB(search || void 0);
  sendResponse_default(res, {
    statusCode: 200,
    message: "Events retrieved successfully",
    data: result
  });
};
var getSingleEvent = async (req, res) => {
  const result = await eventService.getSingleEventFromDB(Number(req.params.id));
  sendResponse_default(res, {
    statusCode: 200,
    message: "Event retrieved successfully",
    data: result
  });
};
var updateEvent = async (req, res) => {
  const result = await eventService.updateEventIntoDB(
    Number(req.params.id),
    req.user.id,
    req.body
  );
  sendResponse_default(res, {
    statusCode: 200,
    message: "Event updated successfully",
    data: result
  });
};
var deleteEvent = async (req, res) => {
  await eventService.deleteEventFromDB(Number(req.params.id), req.user.id);
  sendResponse_default(res, {
    statusCode: 200,
    message: "Event deleted successfully",
    data: null
  });
};
var eventController = {
  createEvent,
  getAllEvents,
  getSingleEvent,
  updateEvent,
  deleteEvent
};

// src/modules/event/event.validation.ts
var import_zod4 = require("zod");
var dateSchema = import_zod4.z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Must be a valid date").transform((v) => {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : d.toISOString();
});
var createEventSchema = import_zod4.z.object({
  title: import_zod4.z.string().trim().min(1, "Title is required"),
  description: import_zod4.z.string().trim().min(1, "Description is required"),
  category: import_zod4.z.string().trim().min(1, "Category is required"),
  date: dateSchema,
  location: import_zod4.z.string().trim().min(1, "Location is required"),
  total_seats: import_zod4.z.number().int("Must be an integer").min(1, "Must be at least 1").max(MAX_INT, "Value is too large"),
  price: import_zod4.z.number().min(0, "Must be 0 or greater").max(9999999999e-2, "Value is too large")
});
var updateEventSchema = createEventSchema.partial().refine((data) => Object.keys(data).length > 0, "At least one field is required");

// src/modules/event/event.route.ts
var router3 = (0, import_express3.Router)();
router3.get("/", eventController.getAllEvents);
router3.get("/:id", validate_middleware_default(idParamSchema, "params"), eventController.getSingleEvent);
router3.post(
  "/",
  auth_middleware_default(USER_ROLE.organizer),
  validate_middleware_default(createEventSchema),
  eventController.createEvent
);
router3.patch(
  "/:id",
  auth_middleware_default(USER_ROLE.organizer),
  validate_middleware_default(idParamSchema, "params"),
  validate_middleware_default(updateEventSchema),
  eventController.updateEvent
);
router3.delete(
  "/:id",
  auth_middleware_default(USER_ROLE.organizer),
  validate_middleware_default(idParamSchema, "params"),
  eventController.deleteEvent
);
var eventRoute = router3;

// src/app.ts
var app = (0, import_express4.default)();
app.use((0, import_cors.default)());
app.use(import_express4.default.json());
app.use(import_express4.default.urlencoded({ extended: true }));
app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "EventHive API is running",
    data: null
  });
});
app.use(async (_req, _res, next) => {
  try {
    await initDB();
    next();
  } catch (error) {
    next(error);
  }
});
app.use("/api/v1/auth", authRoute);
app.use("/api/v1/events", eventRoute);
app.use("/api/v1/bookings", bookingRoute);
app.use((req, _res, next) => {
  next(new AppError(404, `Route ${req.method} ${req.originalUrl} not found`));
});
app.use(error_middleware_default);
var app_default = app;

// src/server.ts
if (!process.env.VERCEL) {
  initDB().then(() => {
    console.log("Database connected!!");
    app_default.listen(env.port, () => {
      console.log(`The Express server is running on the port ${env.port}`);
    });
  }).catch((error) => {
    console.error("Failed to initialize the database:", error);
    process.exit(1);
  });
}
var server_default = app_default;
//# sourceMappingURL=server.cjs.map