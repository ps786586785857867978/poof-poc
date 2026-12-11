// Stripe Checkout in a sandbox. Runs only on the server.

import Stripe from 'stripe';

let client;

function stripe() {
  if (!client) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error('Set STRIPE_SECRET_KEY (a sandbox key) in your environment variables.');
    if (/^(sk|rk)_live_/.test(key)) {
      throw new Error('This POC only runs with Stripe sandbox keys. Use the key from your sandbox, not a live key.');
    }
    client = new Stripe(key);
  }
  return client;
}

export const stripePayments = {
  async createCheckout({ meetup, attendance, origin }) {
    const session = await stripe().checkout.sessions.create({
      mode: 'payment',
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: meetup.currency,
            unit_amount: meetup.share_cents,
            product_data: {
              name: `Poof meetup: ${meetup.group_name}`,
              description: 'Your share of the meetup. The activity stays a surprise.',
            },
          },
        },
      ],
      client_reference_id: attendance.member_id,
      metadata: { meetup_id: meetup.id, member_id: attendance.member_id },
      success_url: `${origin}/confirmed?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?payment=cancelled`,
    });
    return { id: session.id, url: session.url };
  },

  async getCheckout(sessionId) {
    let session;
    try {
      session = await stripe().checkout.sessions.retrieve(sessionId, {
        expand: ['payment_intent.latest_charge'],
      });
    } catch (error) {
      if (error?.statusCode === 404) return null;
      throw error;
    }
    return {
      id: session.id,
      paid: session.payment_status === 'paid',
      paymentStatus: session.payment_status,
      amountCents: session.amount_total,
      currency: session.currency,
      meetupId: session.metadata?.meetup_id,
      memberId: session.metadata?.member_id,
      receiptUrl: session.payment_intent?.latest_charge?.receipt_url ?? null,
    };
  },
};
