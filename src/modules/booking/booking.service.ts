import { pool } from "../../config/db";
import { AppError } from "../../utils/AppError";
import { withTransaction } from "../../utils/withTransaction";
import type { CreateBookingInput } from "./booking.validation";

const BOOKING_COLUMNS = `id, event_id, attendee_id, tickets_booked, total_price,
  status, created_at, updated_at`;

const createBookingIntoDB = (userId: number, payload: CreateBookingInput) =>
  withTransaction(async (client) => {
    const { event_id, tickets_booked } = payload;

    // Lock the event row so concurrent bookings cannot oversell seats
    const found = await client.query(
      `SELECT id, organizer_id, date, available_seats FROM events WHERE id = $1 FOR UPDATE`,
      [event_id],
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
      [tickets_booked, event_id],
    );

    // total_price = event.price * tickets_booked, calculated in SQL (exact decimal math)
    const inserted = await client.query(
      `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
       SELECT e.id, $2::int, $3::int, e.price * $3::int, 'confirmed'
       FROM events e WHERE e.id = $1::int
       RETURNING ${BOOKING_COLUMNS}`,
      [event_id, userId, tickets_booked],
    );
    return inserted.rows[0];
  });

const getUserBookingsFromDB = async (userId: number) => {
  const result = await pool.query(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id AS event_id, e.title AS event_title,
            e.date AS event_date, e.location AS event_location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [userId],
  );

  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
};

const cancelBookingIntoDB = (bookingId: number, userId: number) =>
  withTransaction(async (client) => {
    const foundBooking = await client.query(
      `SELECT id, event_id, attendee_id, tickets_booked, status
       FROM bookings WHERE id = $1 FOR UPDATE`,
      [bookingId],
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
      [booking.event_id],
    );
    const event = foundEvent.rows[0];
    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError(400, "Cannot cancel a booking after the event has started");
    }

    const updated = await client.query(
      `UPDATE bookings SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1
       RETURNING ${BOOKING_COLUMNS}`,
      [bookingId],
    );

    await client.query(
      `UPDATE events
       SET available_seats = available_seats + $1, updated_at = NOW()
       WHERE id = $2`,
      [booking.tickets_booked, booking.event_id],
    );

    return updated.rows[0];
  });

export const bookingService = {
  createBookingIntoDB,
  getUserBookingsFromDB,
  cancelBookingIntoDB,
};