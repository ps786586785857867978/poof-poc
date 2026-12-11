// The real wiring used on Vercel: Supabase + Stripe.

import { createService } from './service.js';
import { createRoutes } from './routes.js';
import { supabaseDb } from './db.js';
import { stripePayments } from './payments.js';

export const routes = createRoutes(createService({ db: supabaseDb, payments: stripePayments }));
