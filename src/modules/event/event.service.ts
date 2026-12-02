import { pool } from "../../config/db";
import { AppError } from "../../utils/AppError";
import { withTransaction } from "../../utils/withTransaction";
import type { CreateEventInput, UpdateEventInput } from "./event.validation";

const EVENT_COLUMNS = `id, title, description, category, date, location,
  total_seats, available_seats, price, organizer_id, created_at, updated_at`;

const UPDATABLE_FIELDS = [
  "title",
  "description",
  "category",
  "date",
  "location",
  "total_seats",
  "price",
] as const;

const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

const createEventIntoDB = async (organizerId: number, payload: CreateEventInput) => {
  const { title, description, category, date, location, total_seats, price } = payload;

  const result = await pool.query(
    `INSERT INTO events
       (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING ${EVENT_COLUMNS}`,
    [title, description, category, date, location, total_seats, price, organizerId],
  );
  return result.rows[0];
};

const getAllEventsFromDB = async (search?: string) => {
  if (search) {
    const pattern = `%${escapeLike(search)}%`;
    const result = await pool.query(
      `SELECT ${EVENT_COLUMNS} FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC, id DESC`,
      [pattern],
    );
    return result.rows;
  }

  const result = await pool.query(
    `SELECT ${EVENT_COLUMNS} FROM events ORDER BY created_at DESC, id DESC`,
  );
  return result.rows;
};

const getSingleEventFromDB = async (id: number) => {
  const result = await pool.query(
    `SELECT e.id, e.title, e.description, e.category, e.date, e.location,
            e.total_seats, e.available_seats, e.price, e.organizer_id,
            e.created_at, e.updated_at,
            u.name AS organizer_name, u.email AS organizer_email
     FROM events e
     JOIN users u ON u.id = e.organizer_id
     WHERE e.id = $1`,
    [id],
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
      email: organizer_email,
    },
    created_at,
    updated_at,
  };
};

const updateEventIntoDB = (id: number, userId: number, payload: UpdateEventInput) =>
  withTransaction(async (client) => {
    const found = await client.query(
      `SELECT id, organizer_id FROM events WHERE id = $1 FOR UPDATE`,
      [id],
    );
    const event = found.rows[0];
    if (!event) {
      throw new AppError(404, "Event not found");
    }
    if (event.organizer_id !== userId) {
      throw new AppError(403, "Forbidden: you can only modify your own events");
    }

    const sets: string[] = [];
    const values: unknown[] = [];

    // Column names come from a fixed whitelist; every value is parameterized
    for (const field of UPDATABLE_FIELDS) {
      const value = payload[field];
      if (value !== undefined) {
        values.push(value);
        sets.push(`${field} = $${values.length}`);
      }
    }

    if (payload.total_seats !== undefined) {
      const soldResult = await client.query(
        `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
         FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
        [id],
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
      values,
    );
    return updated.rows[0];
  });

const deleteEventFromDB = (id: number, userId: number) =>
  withTransaction(async (client) => {
    const found = await client.query(
      `SELECT id, organizer_id FROM events WHERE id = $1 FOR UPDATE`,
      [id],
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
      [id],
    );
    if (confirmed.rowCount && confirmed.rowCount > 0) {
      throw new AppError(400, "Cannot delete an event that has confirmed bookings");
    }

    // Remaining cancelled bookings are removed by ON DELETE CASCADE
    await client.query(`DELETE FROM events WHERE id = $1`, [id]);
    return null;
  });

export const eventService = {
  createEventIntoDB,
  getAllEventsFromDB,
  getSingleEventFromDB,
  updateEventIntoDB,
  deleteEventFromDB,
};