// Supabase access. Runs only on the server, with the secret key.

import { createClient } from '@supabase/supabase-js';
import { HttpError } from './http.js';
import { runSql } from './setup.js';
import { SCHEMA_SQL, SEED_SQL } from './sql.js';

let client;

function supabase() {
  if (!client) {
    // The Vercel Marketplace Supabase integration sets these automatically.
    // SUPABASE_SERVICE_ROLE_KEY is the older name for the same kind of key.
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      throw new HttpError(500, 'The app is not connected to Supabase yet. Add the Supabase integration in Vercel, then redeploy.');
    }
    client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return client;
}

const isMissingTable = (error) => error?.code === 'PGRST205' || error?.code === '42P01';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Run a Supabase query. On a brand-new database the tables don't exist yet:
 * the first time that happens we create them and load the demo data, then retry.
 */
async function query(build) {
  for (let attempt = 0; ; attempt += 1) {
    const { data, error } = await build(supabase());
    if (!error) return data;
    if (!isMissingTable(error) || attempt >= 5) {
      if (isMissingTable(error)) {
        throw new HttpError(503, 'The database is still being set up. Reload the page in a few seconds.');
      }
      throw new Error(`Supabase: ${error.message}`);
    }
    if (attempt === 0) await runSql(SCHEMA_SQL, SEED_SQL);
    await wait(1000); // give Supabase's API a moment to see the new tables
  }
}

const withName = (row) => (row ? { ...row, name: row.members?.name ?? row.member_id, members: undefined } : null);

export const supabaseDb = {
  async getMeetup(meetupId) {
    return query((db) => db.from('meetups').select('*').eq('id', meetupId).maybeSingle());
  },

  async listAttendance(meetupId) {
    const rows = await query((db) =>
      db.from('attendance').select('*, members(name)').eq('meetup_id', meetupId).order('member_id'),
    );
    return rows.map(withName);
  },

  async getAttendance(meetupId, memberId) {
    const row = await query((db) =>
      db
        .from('attendance')
        .select('*, members(name)')
        .eq('meetup_id', meetupId)
        .eq('member_id', memberId)
        .maybeSingle(),
    );
    return withName(row);
  },

  async updateAttendance(meetupId, memberId, patch) {
    await query((db) => db.from('attendance').update(patch).eq('meetup_id', meetupId).eq('member_id', memberId));
  },

  async markRevealed(meetupId, revealedAt) {
    // Only the first reveal counts, even if two people tap at the same moment.
    await query((db) =>
      db.from('meetups').update({ revealed_at: revealedAt }).eq('id', meetupId).is('revealed_at', null),
    );
  },

  async getSecret(meetupId) {
    return query((db) => db.from('activity_secrets').select('*').eq('meetup_id', meetupId).maybeSingle());
  },
};
