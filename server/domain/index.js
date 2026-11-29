import crypto from 'node:crypto';
import { Router } from 'express';
import { pool, withTransaction, HttpError } from '../db.js';
import { getUser, requireUser, requireAdmin, isAdmin, str } from '../http.js';
import { config } from '../../src/config.js';
import { seed } from '../../src/data/seed.js';
import { slotStarts, slotEnd, isValidDate, bookingWindow, isPast, hoursUntil } from './slots.js';

const cfg = config.booking;
const STARTS = slotStarts(cfg);

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS resources (
    id serial PRIMARY KEY,
    name text NOT NULL,
    description text NOT NULL DEFAULT '',
    category text NOT NULL DEFAULT '',
    price numeric(10,2) NOT NULL CHECK (price >= 0),
    emoji text NOT NULL DEFAULT '',
    image_url text,
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS bookings (
    id text PRIMARY KEY,
    user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    resource_id integer NOT NULL REFERENCES resources(id),
    slot_date date NOT NULL,
    start_time text NOT NULL,
    end_time text NOT NULL,
    price numeric(10,2) NOT NULL,
    status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','cancelled')),
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    cancelled_at timestamptz
  );
  -- THE double-booking guard. The database, not application code, guarantees one confirmed booking per slot,
  -- even when two people click "Book" in the same millisecond. Cancelled rows don't block the slot.
  CREATE UNIQUE INDEX IF NOT EXISTS bookings_slot_uidx
    ON bookings (resource_id, slot_date, start_time) WHERE status = 'confirmed';
  CREATE INDEX IF NOT EXISTS bookings_user_idx ON bookings (user_id, slot_date DESC, start_time);
`;

export async function initDomain() {
  await pool.query(SCHEMA);
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM resources');
  if (rows[0].n > 0) return;
  await withTransaction(async (client) => {
    for (const r of seed.resources)
      await client.query(
        'INSERT INTO resources (name, description, category, price, emoji, image_url) VALUES ($1,$2,$3,$4,$5,$6)',
        [r.name, r.description ?? '', r.category ?? '', r.price, r.emoji ?? '', r.imageUrl ?? null],
      );
  });
  console.log(`Seeded ${seed.resources.length} ${config.terms.resources.toLowerCase()}.`);
}

const RESOURCE_COLS = `id, name, description, category, price::float8 AS price, emoji, image_url AS "imageUrl"`;
const BOOKING_COLS = `b.id, b.resource_id AS "resourceId", r.name AS "resourceName", r.emoji,
  to_char(b.slot_date, 'YYYY-MM-DD') AS date, b.start_time AS "start", b.end_time AS "end",
  b.price::float8 AS price, b.status, b.notes, b.created_at AS "createdAt"`;

const newBookingId = () => `BK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

/** Parses :id params once so a junk id is a 404, never a 500 from Postgres. */
const toId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647) throw new HttpError(404, `${config.terms.resource} not found.`);
  return id;
};

function assertBookable(date, start) {
  if (!isValidDate(date)) throw new HttpError(400, 'Please choose a valid date.');
  const { first, last } = bookingWindow(cfg);
  if (date < first || date > last) throw new HttpError(400, `You can book up to ${cfg.daysAhead} days ahead.`);
  if (!STARTS.includes(start)) throw new HttpError(400, `${start} is not a valid time slot.`);
  if (isPast(date, start, cfg.timezone)) throw new HttpError(409, `${start} has already started.`);
}

async function createBookings({ userId, resourceId, date, slots, notes }) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(`SELECT price::float8 AS price, name FROM resources WHERE id = $1 AND active`, [resourceId]);
    if (rows.length === 0) throw new HttpError(404, `${config.terms.resource} not found.`);
    const { price } = rows[0]; // price comes from the database, never from the browser
    const created = [];
    for (const start of [...slots].sort()) {
      assertBookable(date, start);
      try {
        const { rows: ins } = await client.query(
          `INSERT INTO bookings (id, user_id, resource_id, slot_date, start_time, end_time, price, notes)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
          [newBookingId(), userId, resourceId, date, start, slotEnd(start, cfg.slotMinutes), price, notes],
        );
        created.push(ins[0].id);
      } catch (err) {
        if (err.code === '23505') throw new HttpError(409, `${start} was just booked by someone else. Please pick another time.`);
        throw err;
      }
    }
    const { rows: out } = await client.query(
      `SELECT ${BOOKING_COLS} FROM bookings b JOIN resources r ON r.id = b.resource_id WHERE b.id = ANY($1) ORDER BY b.start_time`,
      [created],
    );
    return out;
  });
}

function parseBooking(body) {
  if (!body || typeof body !== 'object') throw new HttpError(400, 'Invalid booking.');
  const resourceId = toId(body.resourceId);
  const date = str(body.date, 10);
  if (!Array.isArray(body.slots) || body.slots.length === 0) throw new HttpError(400, 'Choose at least one time slot.');
  const slots = [...new Set(body.slots.map((s) => str(s, 5)))];
  if (slots.length > cfg.maxSlotsPerBooking)
    throw new HttpError(400, `You can book up to ${cfg.maxSlotsPerBooking} slots at a time.`);
  return { resourceId, date, slots, notes: str(body.notes, 500) };
}

export const domainRouter = Router();

domainRouter.get('/resources', async (_req, res) => {
  const { rows } = await pool.query(`SELECT ${RESOURCE_COLS} FROM resources WHERE active ORDER BY id`);
  res.json(rows);
});

domainRouter.get('/config', (_req, res) => res.json({ ...cfg, ...bookingWindow(cfg), starts: STARTS }));

/** Slot grid for one resource and day. Never reveals who booked a slot. */
domainRouter.get('/resources/:id/availability', async (req, res) => {
  const id = toId(req.params.id);
  const date = str(req.query.date, 10);
  if (!isValidDate(date)) throw new HttpError(400, 'Please choose a valid date.');
  const { rows: found } = await pool.query(`SELECT price::float8 AS price FROM resources WHERE id = $1 AND active`, [id]);
  if (found.length === 0) throw new HttpError(404, `${config.terms.resource} not found.`);

  const user = await getUser(req);
  const { rows } = await pool.query(
    `SELECT start_time, user_id FROM bookings WHERE resource_id = $1 AND slot_date = $2 AND status = 'confirmed'`,
    [id, date],
  );
  const taken = new Map(rows.map((r) => [r.start_time, r.user_id]));
  res.set('Cache-Control', 'no-store'); // availability changes by the second
  res.json({
    date,
    price: found[0].price,
    slots: STARTS.map((start) => ({
      start,
      end: slotEnd(start, cfg.slotMinutes),
      status: isPast(date, start, cfg.timezone) ? 'past' : taken.has(start) ? (user && taken.get(start) === user.id ? 'mine' : 'taken') : 'free',
    })),
  });
});

domainRouter.get('/bookings', requireUser, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${BOOKING_COLS} FROM bookings b JOIN resources r ON r.id = b.resource_id
     WHERE b.user_id = $1 ORDER BY b.slot_date DESC, b.start_time DESC`,
    [req.user.id],
  );
  res.json(rows);
});

domainRouter.post('/bookings', requireUser, async (req, res) => {
  const created = await createBookings({ userId: req.user.id, ...parseBooking(req.body) });
  res.status(201).json(created);
});

domainRouter.post('/bookings/:id/cancel', requireUser, async (req, res) => {
  const id = str(req.params.id, 40);
  const { rows } = await pool.query(
    `SELECT user_id, to_char(slot_date,'YYYY-MM-DD') AS date, start_time, status FROM bookings WHERE id = $1`, [id]);
  const row = rows[0];
  const admin = isAdmin(req.user);
  // Same 404 for "missing" and "someone else's": don't confirm other people's booking ids exist.
  if (!row || (row.user_id !== req.user.id && !admin)) throw new HttpError(404, `${config.terms.booking} not found.`);
  if (row.status === 'cancelled') throw new HttpError(409, 'Already cancelled.');
  if (!admin && hoursUntil(row.date, row.start_time, cfg.timezone) < cfg.cancelHoursBefore)
    throw new HttpError(409, `${config.terms.bookings} can only be cancelled ${cfg.cancelHoursBefore}+ hours in advance.`);
  await pool.query(`UPDATE bookings SET status = 'cancelled', cancelled_at = now() WHERE id = $1 AND status = 'confirmed'`, [id]);
  res.json({ ok: true });
});

domainRouter.get('/admin/bookings', requireAdmin, async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT ${BOOKING_COLS}, u.name AS "userName", u.email AS "userEmail"
     FROM bookings b JOIN resources r ON r.id = b.resource_id JOIN "user" u ON u.id = b.user_id
     ORDER BY b.slot_date DESC, b.start_time DESC LIMIT 500`,
  );
  res.json(rows);
});
