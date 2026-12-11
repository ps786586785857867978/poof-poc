import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dmsToDecimal, distanceMeters } from '../lib/geo.js';

const meetingPoint = { lat: 51.0223333, lng: 4.4877778 };

test('converts the meeting point from degrees/minutes/seconds', () => {
  assert.ok(Math.abs(dmsToDecimal(51, 1, 20.4, 'N') - 51.0223333) < 1e-7);
  assert.ok(Math.abs(dmsToDecimal(4, 29, 16.0, 'E') - 4.4877778) < 1e-7);
  assert.ok(dmsToDecimal(4, 29, 16.0, 'W') < 0);
});

test('distance to the same point is zero', () => {
  assert.equal(distanceMeters(meetingPoint, meetingPoint), 0);
});

test('0.001 degrees of latitude is about 111 m', () => {
  const north = { lat: meetingPoint.lat + 0.001, lng: meetingPoint.lng };
  const d = distanceMeters(meetingPoint, north);
  assert.ok(d > 110 && d < 112.5, `got ${d}`);
});

test('0.001 degrees of longitude is about 70 m at this latitude', () => {
  const east = { lat: meetingPoint.lat, lng: meetingPoint.lng + 0.001 };
  const d = distanceMeters(meetingPoint, east);
  assert.ok(d > 69 && d < 71, `got ${d}`);
});

test('distance is the same in both directions', () => {
  const other = { lat: 51.0262, lng: 4.4805 };
  assert.equal(distanceMeters(meetingPoint, other), distanceMeters(other, meetingPoint));
});
