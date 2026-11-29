/**
 * Pure slot maths – no database, no timezone library.
 * A slot is identified by (venue-local date 'YYYY-MM-DD', venue-local start 'HH:MM').
 * Storing the venue-local wall-clock time (not a UTC instant) avoids every DST/timezone off-by-one:
 * "Court 1, 2026-03-29 09:00" means 09:00 on the wall clock at the venue, always.
 */

export const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
export const fromMinutes = (min) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** All slot start times in a day, e.g. ['08:00','09:00',…]. */
export function slotStarts({ openTime, closeTime, slotMinutes }) {
  const out = [];
  for (let t = toMinutes(openTime); t + slotMinutes <= toMinutes(closeTime); t += slotMinutes) out.push(fromMinutes(t));
  return out;
}

export const slotEnd = (start, slotMinutes) => fromMinutes(toMinutes(start) + slotMinutes);

export const isValidDate = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s ?? '')) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s; // rejects 2026-02-31
};

export function addDays(date, n) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Current wall-clock date/time at the venue: { date: 'YYYY-MM-DD', time: 'HH:MM' }. */
export function venueNow(timeZone, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(now).map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** Bookable dates: today … today + daysAhead (venue time). */
export function bookingWindow({ timezone, daysAhead }, now = new Date()) {
  const today = venueNow(timezone, now).date;
  return { first: today, last: addDays(today, daysAhead) };
}

/** A slot that has already started (or whose day has passed) can't be booked. */
export function isPast(date, start, timezone, now = new Date()) {
  const here = venueNow(timezone, now);
  return date < here.date || (date === here.date && start <= here.time);
}

/** Whole hours from venue-now until the slot starts (negative if started). Uses naive wall-clock arithmetic. */
export function hoursUntil(date, start, timezone, now = new Date()) {
  const here = venueNow(timezone, now);
  const at = (d, t) => Date.parse(`${d}T${t}:00Z`);
  return (at(date, start) - at(here.date, here.time)) / 3_600_000;
}
