// One-time database setup, so nobody has to open the Supabase dashboard.
// Uses the direct Postgres connection that the Vercel Supabase integration provides.

import postgres from 'postgres';
import { SCHEMA_SQL, SEED_SQL, RESET_SQL } from './sql.js';
import { handle, HttpError } from './http.js';

function databaseUrl() {
  const raw = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!raw) {
    throw new HttpError(500, 'No database connection found. In Vercel, connect the Supabase integration to this project, then redeploy.');
  }
  const url = new URL(raw);
  url.search = ''; // drop extras like sslmode or supa=...; SSL is set below
  return url.toString();
}

export async function runSql(...scripts) {
  const sql = postgres(databaseUrl(), {
    ssl: process.env.POSTGRES_SSL === 'disable' ? false : 'require', // 'disable' only for a local test database
    prepare: false, // works through Supabase's connection pooler
    max: 1,
    connect_timeout: 15,
    idle_timeout: 5,
    onnotice: () => {}, // hide "already exists, skipping" notices on repeat runs
  });
  try {
    for (const script of scripts) await sql.unsafe(script);
    await sql.unsafe("notify pgrst, 'reload schema'"); // let Supabase's API see new tables right away
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export const setupRoutes = {
  // GET /api/setup: create the tables and load the demo data. Safe to run again.
  setup: () =>
    handle(async () => {
      await runSql(SCHEMA_SQL, SEED_SQL);
      return { ok: true, message: 'Tables are ready and the demo data is loaded. You can open the app now.' };
    }),

  // POST /api/reset: start the demo again (nobody paid, nothing revealed).
  reset: () =>
    handle(async () => {
      await runSql(RESET_SQL);
      return { ok: true, message: 'Demo reset: nobody has paid and nothing is revealed.' };
    }),
};
