// The whole POC flow through the real routes, with a fake database and fake Stripe.

import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createService } from '../lib/service.js';
import { createRoutes } from '../lib/routes.js';
import { createMemoryDb } from '../dev/memory-db.js';
import { createFakePayments } from '../dev/fake-payments.js';
import { STALE_AFTER_MS } from '../lib/presence.js';

const ORIGIN = 'https://poof-poc.example';
const MEETUP = 'poof-poc';
const POINT = { lat: 51.0223333, lng: 4.4877778 };
const inside = { lat: POINT.lat + 0.0005, lng: POINT.lng, accuracy: 12 }; // about 56 m away
const outside = { lat: POINT.lat + 0.005, lng: POINT.lng, accuracy: 12 }; // about 556 m away

let db, payments, routes, clock;

beforeEach(() => {
  db = createMemoryDb();
  payments = createFakePayments();
  clock = new Date('2026-12-19T13:00:00Z');
  routes = createRoutes(createService({ db, payments, now: () => new Date(clock) }));
});

async function call(route, method, path, body) {
  const request = new Request(`${ORIGIN}${path}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const response = await routes[route](request);
  return { status: response.status, data: await response.json() };
}

const state = (member) => call('state', 'GET', `/api/state?meetup=${MEETUP}&member=${member}`);
const checkout = (member) => call('checkout', 'POST', '/api/checkout', { meetupId: MEETUP, memberId: member });
const confirm = (sessionId, member) => call('confirm', 'POST', '/api/confirm', { sessionId, memberId: member });
const locate = (member, reading) => call('location', 'POST', '/api/location', { meetupId: MEETUP, memberId: member, ...reading });
const reveal = (member) => call('reveal', 'POST', '/api/reveal', { meetupId: MEETUP, memberId: member });

async function payFor(member) {
  const { data } = await checkout(member);
  const sessionId = new URL(data.url).searchParams.get('session_id');
  payments.pay(sessionId);
  const result = await confirm(sessionId, member);
  assert.equal(result.data.confirmed, true);
  return sessionId;
}

test('event state before paying hides the clue and the activity', async () => {
  const { status, data } = await state('lotte');
  assert.equal(status, 200);
  assert.equal(data.me.confirmed, false);
  assert.equal(data.meetup.clue, null);
  assert.equal(data.activity, null);
  assert.equal(JSON.stringify(data).includes('Pottery'), false);
});

test('checkout sends Stripe the right return address and confirm checks payment', async () => {
  const { data } = await checkout('lotte');
  assert.match(data.url, /^https:\/\/poof-poc\.example\/fake-checkout\?session_id=/);
  const sessionId = new URL(data.url).searchParams.get('session_id');
  assert.equal(payments.session(sessionId).successUrl, `${ORIGIN}/confirmed?session_id=${sessionId}`);

  // Opening the confirmation page without paying does not confirm anyone.
  const unpaid = await confirm(sessionId, 'lotte');
  assert.deepEqual(unpaid.data, { confirmed: false, paymentStatus: 'unpaid' });
  assert.equal((await state('lotte')).data.me.confirmed, false);

  payments.pay(sessionId);
  const paid = await confirm(sessionId, 'lotte');
  assert.equal(paid.data.confirmed, true);
  assert.equal(paid.data.amountCents, 3200);

  const after = (await state('lotte')).data;
  assert.equal(after.me.confirmed, true);
  assert.equal(after.meetup.clue, "Wear something you don't mind getting a bit dirty.");
  assert.equal(after.confirmedCount, 1);

  // Paying twice is not possible.
  assert.deepEqual((await checkout('lotte')).data, { alreadyPaid: true });
});

test("someone else's payment session cannot confirm you", async () => {
  const { data } = await checkout('lotte');
  const sessionId = new URL(data.url).searchParams.get('session_id');
  payments.pay(sessionId);
  const result = await confirm(sessionId, 'wout');
  assert.equal(result.status, 403);
  assert.equal((await state('wout')).data.me.confirmed, false);
});

test('unpaid members cannot send their location or reveal', async () => {
  assert.equal((await locate('elise', inside)).status, 403);
  assert.equal((await reveal('elise')).status, 403);
});

test('bad location data is rejected', async () => {
  await payFor('lotte');
  assert.equal((await locate('lotte', { lat: 'x', lng: 4, accuracy: 5 })).status, 400);
  assert.equal((await locate('lotte', { lat: 51, lng: 4 })).status, 400);
});

test('the reveal unlocks only when all 3 phones are within 200 m', async () => {
  for (const member of ['lotte', 'wout', 'elise']) await payFor(member);

  let result = await locate('lotte', inside);
  assert.equal(result.data.me.location.inside, true);
  assert.equal(result.data.hereCount, 1);
  assert.equal(result.data.canReveal, false);

  await locate('wout', inside);
  result = await locate('elise', outside);
  assert.equal(result.data.me.location.inside, false);
  assert.ok(result.data.me.location.distanceM > 500);
  assert.equal(result.data.hereCount, 2);
  assert.equal(result.data.canReveal, false);

  // Tapping reveal anyway (e.g. button enabled in dev tools) is refused by the server.
  const early = await reveal('lotte');
  assert.equal(early.status, 409);
  assert.equal(early.data.hereCount, 2);
  assert.equal(JSON.stringify(early.data).includes('Pottery'), false);

  // An imprecise reading does not count as arriving: her last precise reading (outside) still holds.
  result = await locate('elise', { ...inside, accuracy: 300 });
  assert.equal(result.data.me.location.precise, false);
  assert.equal(result.data.me.phone, 'away');
  assert.equal(result.data.canReveal, false);

  // Elise walks in.
  result = await locate('elise', inside);
  assert.equal(result.data.hereCount, 3);
  assert.equal(result.data.canReveal, true);

  const revealed = await reveal('elise');
  assert.equal(revealed.status, 200);
  assert.equal(revealed.data.revealed, true);
  assert.equal(revealed.data.activity.title, 'Pottery workshop');
  assert.equal(revealed.data.activity.bookingCode, 'PF-2417');

  // Everyone else sees it on their next refresh, even after walking away.
  await locate('wout', outside);
  const wout = (await state('wout')).data;
  assert.equal(wout.revealed, true);
  assert.equal(wout.activity.venue, 'Studio Klei');
  assert.equal(wout.canReveal, false);
});

test('someone who leaves the zone locks the button again', async () => {
  for (const member of ['lotte', 'wout', 'elise']) await payFor(member);
  for (const member of ['lotte', 'wout', 'elise']) await locate(member, inside);
  assert.equal((await state('lotte')).data.canReveal, true);

  await locate('wout', outside);
  assert.equal((await state('lotte')).data.canReveal, false);
});

test('a phone that stops reporting stops counting', async () => {
  for (const member of ['lotte', 'wout', 'elise']) await payFor(member);
  for (const member of ['lotte', 'wout', 'elise']) await locate(member, inside);
  assert.equal((await state('lotte')).data.canReveal, true);

  clock = new Date(clock.getTime() + STALE_AFTER_MS + 1000);
  await locate('lotte', inside);
  await locate('wout', inside);
  const data = (await state('lotte')).data;
  assert.equal(data.members.find((m) => m.id === 'elise').phone, 'stale');
  assert.equal(data.canReveal, false);
});

test('unknown meetup or member gives a clear error', async () => {
  const meetup = await call('state', 'GET', '/api/state?meetup=nope&member=lotte');
  assert.equal(meetup.status, 404);
  const member = await state('nobody');
  assert.equal(member.status, 404);
  assert.match(member.data.error, /not invited/);
});
