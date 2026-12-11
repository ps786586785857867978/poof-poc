import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCHEMA_SQL, SEED_SQL, RESET_SQL } from '../lib/sql.js';

const file = (name) => readFileSync(new URL(`../supabase/${name}`, import.meta.url), 'utf8');

test('supabase/*.sql match the SQL the app runs', () => {
  assert.equal(file('schema.sql'), SCHEMA_SQL);
  assert.equal(file('seed.sql'), SEED_SQL);
  assert.equal(file('reset.sql'), RESET_SQL);
});

test('the seed uses the meeting point 51°01\'20.4"N 4°29\'16.0"E with a 200 m zone', () => {
  assert.match(SEED_SQL, /51\.0223333, 4\.4877778, 200, 3/);
});
