// Same demo data as supabase/seed.sql, for the tests and the offline mock.

export const seedData = {
  members: [
    { id: 'lotte', name: 'Lotte' },
    { id: 'wout', name: 'Wout' },
    { id: 'elise', name: 'Elise' },
  ],
  meetups: [
    {
      id: 'poof-poc',
      group_name: 'Weekend Explorers',
      starts_at: '2026-12-19T13:00:00.000Z',
      area: 'Mechelen',
      meeting_point_name: 'Meeting point, Mechelen',
      meeting_lat: 51.0223333,
      meeting_lng: 4.4877778,
      radius_m: 200,
      required_phones: 3,
      share_cents: 3200,
      currency: 'eur',
      essentials: 'Indoors, step-free access, about 2 hours.',
      cancellation_terms:
        "Cancel at least 24 hours before the meetup for a full refund. After that, the venue's cancellation rules apply.",
      clue: "Wear something you don't mind getting a bit dirty.",
      revealed_at: null,
    },
  ],
  attendance: ['lotte', 'wout', 'elise'].map((memberId) => ({
    meetup_id: 'poof-poc',
    member_id: memberId,
    status: 'invited',
    stripe_session_id: null,
    paid_at: null,
    last_distance_m: null,
    last_accuracy_m: null,
    last_inside: null,
    last_fix_at: null,
    last_seen_at: null,
  })),
  activity_secrets: [
    {
      meetup_id: 'poof-poc',
      title: 'Pottery workshop',
      venue: 'Studio Klei',
      address: 'Mechelen city centre, about 10 minutes on foot',
      lat: 51.0262,
      lng: 4.4805,
      booking_code: 'PF-2417',
      details: 'Two hours at the wheel with a ceramicist. Aprons and clay are provided.',
    },
  ],
};
