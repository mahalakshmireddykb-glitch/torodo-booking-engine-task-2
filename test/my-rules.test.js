
// Additional tests for booking-rules.md.

import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, slotAt } from './helpers/server.js';

const NOW = '2026-12-17T10:00:00+05:30';
const EVENING = 'VN-C1-2026-12-17-18';

let app;

// Start a fresh server and database for each test.
beforeEach(async () => {
  app = await startServer(NOW);
});

afterEach(async () => {
  await app.close();
});

const hold = (
  slotId,
  phone = '9000012345',
  name = 'Arjun'
) => app.post('/api/holds', { slotId, phone, name });

// Original example test.
test('example: the health check answers', async () => {
  const res = await app.get('/api/health');

  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
});

// Additional Test 1: Exact 60-minute booking boundary.
test('a slot can be held exactly 60 minutes before its start', async () => {
  app.setNow('2026-12-17T17:00:00+05:30');

  const res = await hold(EVENING);

  assert.equal(res.status, 201);
  assert.equal(res.body.slotId, EVENING);
});

// Additional Test 2: Expired holds do not count towards the limit.
test('expired holds free up the two-hold limit for a phone number', async () => {
  const first = await hold('VN-C1-2026-12-17-18');

  assert.equal(first.status, 201);

  app.setNow('2026-12-17T10:05:00+05:30');

  const second = await hold('VN-C1-2026-12-17-19');

  assert.equal(second.status, 201);

  app.setNow('2026-12-17T10:10:00+05:30');

  const third = await hold('VN-C1-2026-12-17-20');

  assert.equal(third.status, 201);

  const fourth = await hold('VN-C1-2026-12-17-21');

  assert.equal(fourth.status, 409);
  assert.equal(fourth.body.error.code, 'HOLD_LIMIT');
});

// Additional Test 3: Manual release remains a release after expiry.
test('a manually released hold returns HOLD_RELEASED even after its expiry time', async () => {
  const h = await hold(EVENING);

  assert.equal(h.status, 201);

  const released = await app.del(`/api/holds/${h.body.holdId}`);

  assert.equal(released.status, 204);

  app.setNow('2026-12-17T10:15:00+05:30');

  const res = await app.post(`/api/holds/${h.body.holdId}/confirm`);

  assert.equal(res.status, 409);
  assert.equal(res.body.error.code, 'HOLD_RELEASED');
});

// Additional Test 4: An expired hold cannot take a reclaimed slot.
test('an expired hold cannot be confirmed after another customer claims the slot', async () => {
  const first = await hold(EVENING);

  assert.equal(first.status, 201);

  app.setNow('2026-12-17T10:10:00+05:30');

  const second = await hold(EVENING, '8000054321', 'Neha');

  assert.equal(second.status, 201);

  const oldConfirmation = await app.post(
    `/api/holds/${first.body.holdId}/confirm`
  );

  assert.equal(oldConfirmation.status, 410);
  assert.equal(oldConfirmation.body.error.code, 'HOLD_EXPIRED');

  const newConfirmation = await app.post(
    `/api/holds/${second.body.holdId}/confirm`
  );

  assert.equal(newConfirmation.status, 200);

  const count = app.db.prepare(
    'SELECT COUNT(*) AS n FROM bookings'
  ).get().n;

  assert.equal(count, 1);
});

// Additional Test 5: Repeated release is safe.
test('releasing the same hold twice returns 204 and leaves the slot free', async () => {
  const h = await hold(EVENING);

  assert.equal(h.status, 201);

  const first = await app.del(`/api/holds/${h.body.holdId}`);
  const second = await app.del(`/api/holds/${h.body.holdId}`);

  assert.equal(first.status, 204);
  assert.equal(second.status, 204);

  const grid = await app.get(
    '/api/slots?pitch=VN-C1&date=2026-12-17'
  );

  assert.equal(grid.status, 200);
  assert.equal(slotAt(grid.body, '18:00').status, 'free');
});
