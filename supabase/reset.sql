-- Poof POC: start the demo again (everyone unpaid, nothing revealed).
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
