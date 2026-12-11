# Poof POC: pay, meet, reveal

| | |
|---|---|
| **Live demo** | https://poof-poc.vercel.app (Stripe sandbox: test cards only, no real money) |
| **Research paper** | [docs/Poof technical research.pdf](docs/Poof%20technical%20research.pdf) (6 pages: findings, web vs mobile app, next steps) |
| **Technical design** | [Figma, page "Technical design"](https://www.figma.com/design/kkukn2eCzno2cnkWLgi0bM/Poof?node-id=2335-3131) |
| **Learning site for the team** | Separate repo: `poof-learning-ground` |

Secret keys are not in this repo. They live only in Vercel's environment variables (see `.env.example` for the names).

A proof of concept for Poof's riskiest moment: friends pay their share, meet at one spot,
and the activity is only revealed when all 3 phones are actually there.

**Technical question:** Can a Vue web app on Vercel, with Supabase and a Stripe sandbox,
take each member's payment and unlock the reveal only when 3 phones are within 200 m of one meeting point?

**Success criteria**
- Each member pays on Stripe's hosted test page and comes back confirmed (payment checked on the server with Stripe).
- The reveal button stays locked with 2 of 3 phones in the zone, and unlocks within about 10 seconds of the 3rd arriving.
- The activity can't be seen before the reveal, not even by calling the API directly.
- Works on real iPhones and Android phones at the meeting point (field test below).

**Failure criteria**
- GPS on ordinary phones can't reliably place 3 people inside a 200 m zone.
- People get stuck at the payment step or come back unconfirmed.

## The flow

1. **Who are you?** Each phone picks one member (Lotte, Wout or Elise). This stands in for real login.
2. **Event page.** The meetup without the surprise: date, area, your share, essentials, cancellation terms.
   Tap **Confirm and pay**.
3. **Stripe sandbox.** Stripe's hosted test checkout. Pay with `4242 4242 4242 4242`, any future date, any CVC.
4. **Confirmation page.** The server asks Stripe whether the payment really went through, then shows
   *Payment received* and *Attendance confirmed*, plus your clue. Tap **Go to meetup day**.
5. **Meetup day.** Tap **Share my location**. You see your distance to the meeting point and the status of all 3 phones.
   **Reveal the activity** unlocks only when all 3 are within 200 m. Tap it and the activity appears on every phone.

Meeting point: **51°01'20.4"N 4°29'16.0"E** (51.0223333, 4.4877778), **200 m** radius.

## Stack

| Part | Used for |
|---|---|
| Vue 3 + Vite | The app (`src/`) |
| Vercel Functions | The API (`api/`, logic in `lib/`) |
| Supabase (Postgres) | Members, payment status, distances, the secret activity (tables are created automatically) |
| Stripe Checkout (sandbox) | The payment page |

Everything is JavaScript. The browser never talks to Supabase or Stripe directly; it only calls `/api/*`.

```
api/          one small file per endpoint (state, checkout, confirm, location, reveal)
lib/          the actual logic
  service.js    what each endpoint does
  presence.js   the location rules (radius, GPS accuracy, freshness)
  geo.js        distance maths
  db.js         Supabase queries
  payments.js   Stripe Checkout
  setup.js      creates the tables (and resets the demo)
  sql.js        the database SQL
src/          the Vue app
  views/        Who are you, Event, Confirmed, Meetup day
supabase/     schema.sql, seed.sql, reset.sql (copies of lib/sql.js for the SQL Editor)
go-live.sh    puts it online with the Vercel CLI
tests/        automated tests (npm test)
dev/          offline mode: fake database and fake Stripe page
```

## Put it online (about 10 minutes)

Everything comes from the Vercel Marketplace: Vercel creates a Supabase database and a Stripe sandbox
for the project and fills in their keys itself. You don't need a Stripe account, and nobody copies keys by hand.

In Terminal:

```bash
bash ~/Desktop/poof-poc/go-live.sh
```

The script runs five Vercel CLI steps and stops if one fails (you can run it again):

1. `vercel login`: a browser window opens. Log in, or sign up for a free Hobby account.
2. `vercel link --yes`: creates the project `poof-poc`.
3. `vercel integration add supabase`: creates the database. Pick the free plan, and Frankfurt as the region if asked.
4. `vercel integration add stripe`: creates a Stripe sandbox. You can claim it as a real Stripe account later.
5. `vercel deploy --prod`: puts it online and prints the **Production** link.

The first time anyone opens the app, it creates the database tables and the demo data by itself.
(You can also open `https://your-app.vercel.app/api/setup` once to do it on purpose.)
Functions run in Frankfurt (`regions` in `vercel.json`), next to the database.

### Try it with 3 phones
Open the Production link on 3 phones and pick a different person on each.
Shortcut links: `https://your-app.vercel.app/?as=lotte`, `?as=wout`, `?as=elise`.

**Start over:** open meetup day with `?debug=1` and tap **Reset the demo for everyone**,
or run `supabase/reset.sql` in the Supabase SQL Editor (Vercel > Storage > your database > Open in Supabase).

### Doing it by hand instead
If you'd rather use your own Supabase and Stripe accounts: run `supabase/schema.sql` and `supabase/seed.sql` in the
Supabase SQL Editor, then add `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `STRIPE_SECRET_KEY` (a sandbox key) under
Vercel > Project > Settings > Environment Variables, and redeploy. The app refuses to start with a live Stripe key.

## Run it on your laptop

You need Node.js 20 or newer (`node -v` to check, or install it from nodejs.org).

```bash
npm install
npm test          # 23 automated tests: distance maths, location rules, SQL, the whole flow
npm run mock      # offline mode at http://localhost:4173, no accounts needed
```

Offline mode uses a fake database and a fake checkout page, so you can click through everything without Supabase or Stripe.
Its data resets when you stop it (Ctrl+C).

**Play all 3 friends on one laptop.** Each browser tab can be a different person. Open three tabs:

- http://localhost:4173/?as=lotte
- http://localhost:4173/?as=wout
- http://localhost:4173/?as=elise

In each tab: **Confirm and pay**, **Pay** on the fake checkout, then **Go to meetup day**.
All three tabs share your laptop's real location, so fake it per tab: add `?debug=1` to the address
(`http://localhost:4173/meetup-day?debug=1`) and use **At the meeting point** or **1 km away**.
Put two tabs at the meeting point and check the button stays locked, then move the third in and reveal.

With the real services:

```bash
npm i -g vercel
vercel link              # connect to your Vercel project
vercel env pull .env.local
vercel dev               # app + API at http://localhost:3000
```

## Testing the location

**At home.** Add `?debug=1` to the meetup day address (`/meetup-day?debug=1`). Buttons let you pretend to be
at the meeting point or 1 km away. In Chrome on a laptop you can also use
**DevTools > More tools > Sensors > Location** and type the coordinates.

**At the meeting point (the real proof).** With 3 phones (mix iPhone and Android):

1. Run `reset.sql`. Everyone pays and opens meetup day about 400 m away. Tap **Share my location** on each phone.
2. Walk in one at a time. Note where each phone switches to *At the meeting point* and the GPS accuracy it shows.
3. Check the button stays locked at 2 of 3 and unlocks when the 3rd arrives.
4. Tap reveal on one phone and check the others show the activity within a few seconds.
5. Walk one phone out of the zone before revealing (another round) and check the button locks again.

| # | Check | Expected | Result |
|---|---|---|---|
| 1 | Pay with 4242 card | Back on *You're in*, payment received | |
| 2 | Pay with `4000 0000 0000 0002` | Stripe refuses, member stays unconfirmed | |
| 3 | Pay with `4000 0027 6000 3184` | 3D Secure test screen, then confirmed | |
| 4 | Cancel on Stripe's page | *Payment cancelled* message, not charged | |
| 5 | 2 phones in the zone | Button locked, "Waiting for ..." | |
| 6 | 3rd phone arrives | Button unlocks within ~10 s | |
| 7 | Reveal | Activity on all 3 phones | |
| 8 | Distance where each phone switched (iPhone / Android) | Close to 200 m | |
| 9 | GPS accuracy shown at the meeting point | Under 100 m | |

Payments show up in the Stripe Dashboard (sandbox) under **Payments**.

## How the location check works

- Each phone sends its position while the meetup day page is open: on every move (at most every 4 s), and again every 15 s
  when standing still. The screen is kept awake where the browser allows it.
- The **server** works out the distance. Only the distance is stored, never the coordinates.
- A phone counts as *at the meeting point* when its last precise reading (GPS accuracy 100 m or better) was within 200 m,
  and that reading is less than 3 minutes old. A phone that leaves or stops sending stops counting.
- The reveal is checked again on the server when someone taps the button. The activity lives in its own locked table
  that only the server can read.
- Tune the numbers in `lib/presence.js` (`MAX_ACCURACY_M`, `STALE_AFTER_MS`) and `radius_m` in the seed.

## What this POC leaves out

- **Real login.** Anyone with the link can pick any member. Fine for a demo, not for real users.
- **Fake locations.** `?debug=1` lets anyone fake being at the meeting point. Remove it before real users touch this.
- **Open reset.** Anyone who knows the address can reset the demo (`POST /api/reset`). Fine for a class demo only.
- **Holds instead of instant payment.** The POC charges right away. The real concept would hold each share and only charge
  once everyone has paid and the venue accepts (`payment_intent_data.capture_method: 'manual'` in `lib/payments.js`).
- **Stripe webhook.** Confirmation happens when the member lands back on the app. If someone closes the tab on Stripe's
  page after paying, they stay unconfirmed. A webhook on `checkout.session.completed` would fix that.
- **Live updates.** Phones check for changes every 3 seconds instead of using Supabase Realtime.
- One hard-coded meetup and 3 members, no refunds or cancellations.

## Findings (fill in after the field test)

**Status:** SUCCESS / PARTIAL / FAILED
**Decision:** GO / NO-GO / ALTERNATIVE

- What worked:
- What didn't:
- Distance at which phones switched, per phone:
- GPS accuracy at the meeting point, per phone:
- Next steps:
