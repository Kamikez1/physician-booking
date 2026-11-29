import test from 'node:test';
import assert from 'node:assert/strict';
import { slotStarts, slotEnd, isValidDate, addDays, venueNow, isPast, hoursUntil, bookingWindow } from '../server/domain/slots.js';

const day = { openTime: '08:00', closeTime: '21:00', slotMinutes: 60 };

test('slotStarts builds the grid and never overruns closing time', () => {
  const starts = slotStarts(day);
  assert.equal(starts.length, 13);
  assert.equal(starts[0], '08:00');
  assert.equal(starts.at(-1), '20:00');
  assert.deepEqual(slotStarts({ openTime: '09:00', closeTime: '10:30', slotMinutes: 30 }), ['09:00', '09:30', '10:00']);
});

test('slotEnd adds the slot length', () => {
  assert.equal(slotEnd('09:30', 45), '10:15');
});

test('isValidDate rejects malformed and impossible dates', () => {
  assert.equal(isValidDate('2026-03-29'), true);
  for (const bad of ['2026-02-31', '2026-3-9', 'tomorrow', '', undefined, '2026-13-01']) assert.equal(isValidDate(bad), false, String(bad));
});

test('addDays crosses month and year boundaries', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('venueNow uses the venue timezone, not the server timezone', () => {
  const instant = new Date('2026-07-01T23:30:00Z');
  assert.deepEqual(venueNow('Europe/London', instant), { date: '2026-07-02', time: '00:30' }); // BST = UTC+1
  assert.deepEqual(venueNow('America/New_York', instant), { date: '2026-07-01', time: '19:30' });
});

test('isPast: started slots and earlier days are not bookable', () => {
  const now = new Date('2026-07-01T10:15:00Z'); // 11:15 in London
  assert.equal(isPast('2026-06-30', '20:00', 'Europe/London', now), true);
  assert.equal(isPast('2026-07-01', '11:00', 'Europe/London', now), true);
  assert.equal(isPast('2026-07-01', '12:00', 'Europe/London', now), false);
  assert.equal(isPast('2026-07-02', '08:00', 'Europe/London', now), false);
});

test('hoursUntil measures the wall-clock gap used by the cancellation rule', () => {
  const now = new Date('2026-07-01T10:00:00Z'); // 11:00 London
  assert.equal(hoursUntil('2026-07-01', '15:00', 'Europe/London', now), 4);
  assert.equal(hoursUntil('2026-07-01', '09:00', 'Europe/London', now) < 0, true);
});

test('bookingWindow spans today through daysAhead', () => {
  const w = bookingWindow({ timezone: 'UTC', daysAhead: 14 }, new Date('2026-07-01T00:00:00Z'));
  assert.deepEqual(w, { first: '2026-07-01', last: '2026-07-15' });
});
