// What the POC actually does. Database and Stripe are passed in,
// so the same logic runs on Vercel, in the tests and in the offline mock.

import { HttpError } from './http.js';
import { evaluateReading, phoneStatus, summarize, MAX_ACCURACY_M, STALE_AFTER_MS } from './presence.js';

export function createService({ db, payments, now = () => new Date() }) {
  async function loadMeetup(meetupId) {
    if (!meetupId) throw new HttpError(400, 'Missing meetup id.');
    const meetup = await db.getMeetup(meetupId);
    if (!meetup) throw new HttpError(404, `There is no meetup called "${meetupId}". Did you run supabase/seed.sql?`);
    return meetup;
  }

  async function loadAttendance(meetupId, memberId) {
    if (!memberId) throw new HttpError(400, 'Missing member id. Choose who you are first.');
    const row = await db.getAttendance(meetupId, memberId);
    if (!row) throw new HttpError(404, 'This person is not invited to this meetup.');
    return row;
  }

  function requireConfirmed(row) {
    if (row.status !== 'confirmed') {
      throw new HttpError(403, 'Confirm and pay for the meetup first.');
    }
  }

  async function getState(meetupId, memberId) {
    const meetup = await loadMeetup(meetupId);
    const rows = await db.listAttendance(meetupId);
    const time = now();
    const me = memberId ? rows.find((row) => row.member_id === memberId) : null;
    if (memberId && !me) throw new HttpError(404, 'This person is not invited to this meetup.');

    const meConfirmed = me?.status === 'confirmed';
    const revealed = Boolean(meetup.revealed_at);
    const { hereCount, required, canReveal } = summarize(meetup, rows, time);
    const secret = revealed && meConfirmed ? await db.getSecret(meetupId) : null;

    return {
      meetup: {
        id: meetup.id,
        groupName: meetup.group_name,
        startsAt: meetup.starts_at,
        area: meetup.area,
        meetingPoint: {
          name: meetup.meeting_point_name,
          lat: meetup.meeting_lat,
          lng: meetup.meeting_lng,
          radiusM: meetup.radius_m,
        },
        shareCents: meetup.share_cents,
        currency: meetup.currency,
        essentials: meetup.essentials,
        cancellationTerms: meetup.cancellation_terms,
        clue: meConfirmed ? meetup.clue : null, // the clue comes after booking
      },
      me: me
        ? {
            id: me.member_id,
            name: me.name,
            confirmed: meConfirmed,
            paidAt: me.paid_at,
            phone: phoneStatus(me, time),
            location: me.last_seen_at
              ? {
                  distanceM: Math.round(me.last_distance_m),
                  accuracyM: Math.round(me.last_accuracy_m),
                  inside: me.last_inside,
                  precise: me.last_accuracy_m <= MAX_ACCURACY_M,
                  seenAt: me.last_seen_at,
                }
              : null,
          }
        : null,
      members: rows.map((row) => ({
        id: row.member_id,
        name: row.name,
        confirmed: row.status === 'confirmed',
        phone: phoneStatus(row, time),
      })),
      confirmedCount: rows.filter((row) => row.status === 'confirmed').length,
      hereCount,
      requiredPhones: required,
      canReveal: canReveal && meConfirmed && !revealed,
      revealed,
      activity: secret
        ? {
            title: secret.title,
            venue: secret.venue,
            address: secret.address,
            lat: secret.lat,
            lng: secret.lng,
            bookingCode: secret.booking_code,
            details: secret.details,
          }
        : null,
      rules: {
        radiusM: meetup.radius_m,
        maxAccuracyM: MAX_ACCURACY_M,
        staleAfterSeconds: STALE_AFTER_MS / 1000,
      },
    };
  }

  async function startCheckout(meetupId, memberId, origin) {
    const meetup = await loadMeetup(meetupId);
    const me = await loadAttendance(meetupId, memberId);
    if (me.status === 'confirmed') return { alreadyPaid: true };

    const session = await payments.createCheckout({ meetup, attendance: me, origin });
    await db.updateAttendance(meetupId, memberId, { stripe_session_id: session.id });
    return { url: session.url };
  }

  async function confirmPayment(sessionId, memberId) {
    if (!sessionId) throw new HttpError(400, 'Missing Stripe session id.');
    const checkout = await payments.getCheckout(sessionId);
    if (!checkout) throw new HttpError(404, 'Stripe does not know this payment session.');
    if (memberId && checkout.memberId !== memberId) {
      throw new HttpError(403, 'This payment belongs to someone else. Switch to the person who paid.');
    }

    const me = await loadAttendance(checkout.meetupId, checkout.memberId);
    if (!checkout.paid) {
      return { confirmed: false, paymentStatus: checkout.paymentStatus };
    }
    if (me.status !== 'confirmed') {
      await db.updateAttendance(checkout.meetupId, checkout.memberId, {
        status: 'confirmed',
        paid_at: now().toISOString(),
        stripe_session_id: checkout.id,
      });
    }
    return {
      confirmed: true,
      memberId: checkout.memberId,
      amountCents: checkout.amountCents,
      currency: checkout.currency,
      receiptUrl: checkout.receiptUrl,
    };
  }

  async function reportLocation(meetupId, memberId, reading) {
    const lat = Number(reading?.lat);
    const lng = Number(reading?.lng);
    const accuracy = Number(reading?.accuracy);
    const valid =
      Number.isFinite(lat) && Math.abs(lat) <= 90 &&
      Number.isFinite(lng) && Math.abs(lng) <= 180 &&
      Number.isFinite(accuracy) && accuracy > 0;
    if (!valid) throw new HttpError(400, 'Send lat, lng and accuracy (metres) as numbers.');

    const meetup = await loadMeetup(meetupId);
    const me = await loadAttendance(meetupId, memberId);
    requireConfirmed(me);

    const time = now().toISOString();
    const { distanceM, inside } = evaluateReading(meetup, { lat, lng, accuracy });
    const patch = {
      last_distance_m: distanceM,
      last_accuracy_m: accuracy,
      last_seen_at: time,
    };
    if (inside !== null) {
      patch.last_inside = inside;
      patch.last_fix_at = time;
    }
    await db.updateAttendance(meetupId, memberId, patch);
    return getState(meetupId, memberId);
  }

  async function reveal(meetupId, memberId) {
    const meetup = await loadMeetup(meetupId);
    const me = await loadAttendance(meetupId, memberId);
    requireConfirmed(me);

    if (!meetup.revealed_at) {
      // Check again on the server: a disabled button in the browser is not a lock.
      const rows = await db.listAttendance(meetupId);
      const { hereCount, required, canReveal } = summarize(meetup, rows, now());
      if (!canReveal) {
        throw new HttpError(
          409,
          `${hereCount} of ${required} phones are at the meeting point. The activity stays hidden until all ${required} are there.`,
          { hereCount, required },
        );
      }
      await db.markRevealed(meetupId, now().toISOString());
    }
    return getState(meetupId, memberId);
  }

  return { getState, startCheckout, confirmPayment, reportLocation, reveal };
}
