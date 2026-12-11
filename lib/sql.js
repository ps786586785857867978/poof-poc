// The database SQL, kept in one place. supabase/*.sql are copies of these
// (tests/sql.test.js checks they match) for running by hand in the Supabase SQL Editor.

export const SCHEMA_SQL = `-- Poof POC: database tables.
-- The app runs this for you when you open /api/setup once after deploying.
-- You can also paste it into Supabase > SQL Editor, then run seed.sql.

create table if not exists members (
  id   text primary key,
  name text not null
);

create table if not exists meetups (
  id                 text primary key,
  group_name         text not null,
  starts_at          timestamptz not null,
  area               text not null,
  meeting_point_name text not null,
  meeting_lat        double precision not null,
  meeting_lng        double precision not null,
  radius_m           integer not null default 200,
  required_phones    integer not null default 3,
  share_cents        integer not null,
  currency           text not null default 'eur',
  essentials         text,
  cancellation_terms text,
  clue               text,
  revealed_at        timestamptz
);

-- One row per invited member. Location is stored as a distance only:
-- we never keep anyone's coordinates.
create table if not exists attendance (
  meetup_id         text not null references meetups (id) on delete cascade,
  member_id         text not null references members (id) on delete cascade,
  status            text not null default 'invited'
                    check (status in ('invited', 'confirmed')),
  stripe_session_id text,
  paid_at           timestamptz,
  last_distance_m   double precision,
  last_accuracy_m   double precision,
  last_inside       boolean,
  last_fix_at       timestamptz,  -- last reading precise enough to judge inside/outside
  last_seen_at      timestamptz,  -- last reading of any quality
  primary key (meetup_id, member_id)
);

-- The surprise. Kept in its own table so nothing can read it by accident.
create table if not exists activity_secrets (
  meetup_id    text primary key references meetups (id) on delete cascade,
  title        text not null,
  venue        text not null,
  address      text,
  lat          double precision,
  lng          double precision,
  booking_code text,
  details      text
);

-- Lock everything. With RLS on and no policies, the browser (publishable key)
-- can't read or write any of these tables. Only the Vercel functions can,
-- because they use the secret key, which bypasses RLS.
alter table members          enable row level security;
alter table meetups          enable row level security;
alter table attendance       enable row level security;
alter table activity_secrets enable row level security;

revoke all on members, meetups, attendance, activity_secrets from anon, authenticated;
grant select, insert, update, delete on members, meetups, attendance, activity_secrets to service_role;
`;

export const SEED_SQL = `-- Poof POC: demo data. Safe to run more than once.
-- Meeting point: 51°01'20.4"N 4°29'16.0"E  =  51.0223333, 4.4877778

insert into members (id, name) values
  ('lotte', 'Lotte'),
  ('wout',  'Wout'),
  ('elise', 'Elise')
on conflict (id) do update set name = excluded.name;

insert into meetups (
  id, group_name, starts_at, area,
  meeting_point_name, meeting_lat, meeting_lng, radius_m, required_phones,
  share_cents, currency, essentials, cancellation_terms, clue
) values (
  'poof-poc',
  'Weekend Explorers',
  '2026-12-19 14:00:00+01',
  'Mechelen',
  'Meeting point, Mechelen',
  51.0223333, 4.4877778, 200, 3,
  3200, 'eur',
  'Indoors, step-free access, about 2 hours.',
  'Cancel at least 24 hours before the meetup for a full refund. After that, the venue''s cancellation rules apply.',
  'Wear something you don''t mind getting a bit dirty.'
)
on conflict (id) do update set
  group_name         = excluded.group_name,
  starts_at          = excluded.starts_at,
  area               = excluded.area,
  meeting_point_name = excluded.meeting_point_name,
  meeting_lat        = excluded.meeting_lat,
  meeting_lng        = excluded.meeting_lng,
  radius_m           = excluded.radius_m,
  required_phones    = excluded.required_phones,
  share_cents        = excluded.share_cents,
  currency           = excluded.currency,
  essentials         = excluded.essentials,
  cancellation_terms = excluded.cancellation_terms,
  clue               = excluded.clue;

insert into attendance (meetup_id, member_id) values
  ('poof-poc', 'lotte'),
  ('poof-poc', 'wout'),
  ('poof-poc', 'elise')
on conflict (meetup_id, member_id) do nothing;

insert into activity_secrets (
  meetup_id, title, venue, address, lat, lng, booking_code, details
) values (
  'poof-poc',
  'Pottery workshop',
  'Studio Klei',
  'Mechelen city centre, about 10 minutes on foot',
  51.0262, 4.4805,
  'PF-2417',
  'Two hours at the wheel with a ceramicist. Aprons and clay are provided.'
)
on conflict (meetup_id) do update set
  title        = excluded.title,
  venue        = excluded.venue,
  address      = excluded.address,
  lat          = excluded.lat,
  lng          = excluded.lng,
  booking_code = excluded.booking_code,
  details      = excluded.details;
`;

export const RESET_SQL = `-- Poof POC: start the demo again (everyone unpaid, nothing revealed).
-- Run in Supabase > SQL Editor before each rehearsal or test round.

update attendance set
  status            = 'invited',
  stripe_session_id = null,
  paid_at           = null,
  last_distance_m   = null,
  last_accuracy_m   = null,
  last_inside       = null,
  last_fix_at       = null,
  last_seen_at      = null
where meetup_id = 'poof-poc';

update meetups set revealed_at = null where id = 'poof-poc';
`;
