// A stand-in for Stripe Checkout with the same functions as lib/payments.js.
// Its "checkout page" is served by dev/mock-server.js.

export function createFakePayments() {
  const sessions = new Map();
  let counter = 0;

  return {
    async createCheckout({ meetup, attendance, origin }) {
      const id = `cs_test_fake_${++counter}`;
      sessions.set(id, {
        id,
        paid: false,
        meetupId: meetup.id,
        memberId: attendance.member_id,
        amountCents: meetup.share_cents,
        currency: meetup.currency,
        title: `Poof meetup: ${meetup.group_name}`,
        successUrl: `${origin}/confirmed?session_id=${id}`,
        cancelUrl: `${origin}/?payment=cancelled`,
      });
      return { id, url: `${origin}/fake-checkout?session_id=${id}` };
    },

    async getCheckout(sessionId) {
      const session = sessions.get(sessionId);
      if (!session) return null;
      return {
        id: session.id,
        paid: session.paid,
        paymentStatus: session.paid ? 'paid' : 'unpaid',
        amountCents: session.amountCents,
        currency: session.currency,
        meetupId: session.meetupId,
        memberId: session.memberId,
        receiptUrl: null,
      };
    },

    // Used by the fake checkout page and the tests.
    session: (sessionId) => sessions.get(sessionId),
    pay(sessionId) {
      const session = sessions.get(sessionId);
      if (session) session.paid = true;
      return session;
    },
  };
}
