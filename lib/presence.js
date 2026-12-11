// The rules that decide whether a phone counts as "at the meeting point".
// Change the numbers here to tune the POC.

import { distanceMeters } from './geo.js';

/** A reading less precise than this can't tell inside from outside, so it is ignored for the check. */
export const MAX_ACCURACY_M = 100;

/** A phone that hasn't sent a precise reading for this long no longer counts. */
export const STALE_AFTER_MS = 3 * 60 * 1000;

/**
 * Judge one GPS reading against the meeting point.
 * inside is true/false, or null when the reading is too imprecise to judge.
 */
export function evaluateReading(meetup, reading) {
  const distanceM = distanceMeters(
    { lat: meetup.meeting_lat, lng: meetup.meeting_lng },
    { lat: reading.lat, lng: reading.lng },
  );
  const precise = reading.accuracy <= MAX_ACCURACY_M;
  return { distanceM, inside: precise ? distanceM <= meetup.radius_m : null };
}

/**
 * Status of one member's phone right now:
 * not_confirmed | here | away | weak | stale | unknown
 */
export function phoneStatus(attendance, now) {
  if (attendance.status !== 'confirmed') return 'not_confirmed';
  const isFresh = (time) => Boolean(time) && now.getTime() - new Date(time).getTime() <= STALE_AFTER_MS;
  if (isFresh(attendance.last_fix_at)) return attendance.last_inside ? 'here' : 'away';
  if (isFresh(attendance.last_seen_at)) return 'weak';
  return attendance.last_seen_at ? 'stale' : 'unknown';
}

/** Count the phones at the meeting point and decide whether the reveal is allowed. */
export function summarize(meetup, attendanceRows, now) {
  const hereCount = attendanceRows.filter((row) => phoneStatus(row, now) === 'here').length;
  return {
    hereCount,
    required: meetup.required_phones,
    canReveal: hereCount >= meetup.required_phones,
  };
}
