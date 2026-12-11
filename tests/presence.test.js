import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateReading, phoneStatus, summarize, MAX_ACCURACY_M, STALE_AFTER_MS } from '../lib/presence.js';

const meetup = { meeting_lat: 51.0223333, meeting_lng: 4.4877778, radius_m: 200, required_phones: 3 };
const metresNorth = (m) => ({ lat: meetup.meeting_lat + m / 111195, lng: meetup.meeting_lng });
const now = new Date('2026-12-19T13:05:00Z');
const ago = (ms) => new Date(now.getTime() - ms).toISOString();

test('a precise reading 150 m away is inside the 200 m zone', () => {
  const result = evaluateReading(meetup, { ...metresNorth(150), accuracy: 10 });
  assert.equal(result.inside, true);
  assert.ok(Math.abs(result.distanceM - 150) < 1);
});

test('a precise reading 250 m away is outside', () => {
  assert.equal(evaluateReading(meetup, { ...metresNorth(250), accuracy: 10 }).inside, false);
});

test('the edge counts as inside', () => {
  assert.equal(evaluateReading(meetup, { ...metresNorth(199.5), accuracy: 5 }).inside, true);
});

test('an imprecise reading cannot decide, even right at the meeting point', () => {
  const result = evaluateReading(meetup, { ...metresNorth(0), accuracy: MAX_ACCURACY_M + 1 });
  assert.equal(result.inside, null);
});

const row = (extra) => ({ status: 'confirmed', last_inside: null, last_fix_at: null, last_seen_at: null, ...extra });

test('phone status covers every case', () => {
  assert.equal(phoneStatus(row({ status: 'invited' }), now), 'not_confirmed');
  assert.equal(phoneStatus(row({}), now), 'unknown');
  assert.equal(phoneStatus(row({ last_inside: true, last_fix_at: ago(10_000), last_seen_at: ago(10_000) }), now), 'here');
  assert.equal(phoneStatus(row({ last_inside: false, last_fix_at: ago(10_000), last_seen_at: ago(10_000) }), now), 'away');
  assert.equal(phoneStatus(row({ last_seen_at: ago(10_000) }), now), 'weak');
  const old = ago(STALE_AFTER_MS + 1000);
  assert.equal(phoneStatus(row({ last_inside: true, last_fix_at: old, last_seen_at: old }), now), 'stale');
});

test('reveal needs all 3 phones here', () => {
  const here = row({ last_inside: true, last_fix_at: ago(5000), last_seen_at: ago(5000) });
  const away = row({ last_inside: false, last_fix_at: ago(5000), last_seen_at: ago(5000) });
  assert.deepEqual(summarize(meetup, [here, here, away], now), { hereCount: 2, required: 3, canReveal: false });
  assert.deepEqual(summarize(meetup, [here, here, here], now), { hereCount: 3, required: 3, canReveal: true });
});

test('a member who has not paid never counts, even at the meeting point', () => {
  const here = row({ last_inside: true, last_fix_at: ago(5000), last_seen_at: ago(5000) });
  const unpaidButThere = { ...here, status: 'invited' };
  assert.equal(summarize(meetup, [here, here, unpaidButThere], now).canReveal, false);
});
