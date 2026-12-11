// An in-memory stand-in for Supabase with the same functions as lib/db.js.

import { seedData } from './seed-data.js';

export function createMemoryDb(seed = seedData) {
  let data = structuredClone(seed);
  const copy = (value) => (value == null ? null : structuredClone(value));
  const nameOf = (memberId) => data.members.find((m) => m.id === memberId)?.name ?? memberId;
  const findRow = (meetupId, memberId) =>
    data.attendance.find((a) => a.meetup_id === meetupId && a.member_id === memberId);

  return {
    async getMeetup(meetupId) {
      return copy(data.meetups.find((m) => m.id === meetupId));
    },
    async listAttendance(meetupId) {
      return data.attendance
        .filter((a) => a.meetup_id === meetupId)
        .sort((a, b) => a.member_id.localeCompare(b.member_id))
        .map((a) => ({ ...copy(a), name: nameOf(a.member_id) }));
    },
    async getAttendance(meetupId, memberId) {
      const row = findRow(meetupId, memberId);
      return row ? { ...copy(row), name: nameOf(memberId) } : null;
    },
    async updateAttendance(meetupId, memberId, patch) {
      const row = findRow(meetupId, memberId);
      if (row) Object.assign(row, structuredClone(patch));
    },
    async markRevealed(meetupId, revealedAt) {
      const meetup = data.meetups.find((m) => m.id === meetupId);
      if (meetup && !meetup.revealed_at) meetup.revealed_at = revealedAt;
    },
    async getSecret(meetupId) {
      return copy(data.activity_secrets.find((s) => s.meetup_id === meetupId));
    },
    reset() {
      data = structuredClone(seed);
    },
  };
}
