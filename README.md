# Duna Tour — SaaS de Atendimento e Reservas para Turismo

Multi-tenant Next.js app: WhatsApp/Instagram AI concierge per tour type, a
booking engine that owns every business rule, and the three-screen admin
panel you spec'd (Dashboard, Conversations/CRM, Calendar) plus a Services
screen for configuring each tour's AI persona.

Built, migrated, seeded, and smoke-tested end-to-end in this environment —
see "What's verified working" below.

## Stack

- **Next.js 16** (App Router, TypeScript) — pages + API routes in one app
- **Drizzle ORM + SQLite** (via `better-sqlite3`) — chosen instead of Prisma
  because this sandbox's network policy blocks Prisma's engine-binary
  download; Drizzle needs no external binary, so it just works. Swapping to
  Postgres for real production traffic is a one-file change
  (`src/db/client.ts` + `drizzle.config.ts` — point `dialect` at `postgresql`
  and use `drizzle-orm/node-postgres` or a hosted Postgres like Neon/Supabase).
- **JWT session cookie** for admin login (`src/lib/tenant.ts`)
- **Tailwind v4** with a custom "harbor logbook" token system
  (`src/app/globals.css`) — deep lagoon teal, dune sand, sunset coral;
  Fraunces/Public Sans/IBM Plex Mono type system (see note on fonts below)

## Architecture — why it's built this way

**Everything is scoped by `company_id`.** Every business table
(`leads`, `reservations`, `conversations`, `messages`, `services`,
`availability_slots`, `drivers`) carries it, and every query in
`src/lib/queries.ts` and `src/lib/booking.ts` filters on it. There is
deliberately no "get all reservations across companies" query anywhere —
that's what makes Company A structurally unable to see Company B's data,
today with one company and later with a hundred.

**The AI never touches business state.** `src/lib/ai.ts` only classifies
intent, extracts entities, and drafts reply text. `src/lib/booking.ts` is
the only code that checks real availability, computes price, and writes a
reservation. The webhook handler
(`src/app/api/webhook/whatsapp/route.ts`) wires them together in the exact
order you specified:

```
Message -> Webhook -> Backend -> Classify intent (AI) -> Execute system rule
        -> Respond to customer -> Save everything to DB
```

**Per-service AI persona.** Each row in `services` has an `aiPersona` field
— the buggy-tour agent talks with adventure energy and reminds people to
bring sunscreen; the boat-tour agent is calm and romantic and mentions the
welcome drink. Same booking engine underneath, different voice per product
line. Configured on the Services screen.

## What's verified working right now

Run inside this sandbox and confirmed:

- `npm run build` — clean production build, zero errors
- `npm run db:migrate && npm run db:seed` — schema applied, demo company
  ("Duna Tour Passeios") seeded with 2 services, 2 drivers, 15 slots across
  5 days, 6 leads spanning all 4 CRM statuses, 3 reservations
- Login -> all 4 admin pages return **200** authenticated, **307 redirect**
  to `/login` when not authenticated
- Real seeded data confirmed present in each page's rendered HTML (lead
  names on the CRM board, both services' distinct personas, driver names on
  the calendar, a slot correctly flagged "lotado"/full)
- **Full webhook round-trip**: sent a simulated Meta webhook POST
  ("Oi, quero saber horarios do buggy") -> correctly classified as
  `check_availability` -> pulled real open slots from the booking engine ->
  drafted a natural-language reply listing them -> "sent" (mock-logged, since
  no WhatsApp token is configured here) -> persisted lead, conversation, and
  both messages to the database, all correctly tagged with `company_id`

What is **not** live-tested here (needs real credentials this sandbox
doesn't have, see below): actual OpenAI calls, actual WhatsApp/Instagram
message delivery, Google Calendar sync, Google Business, and payment
webhooks. The code paths exist and are written against the real APIs'
documented shapes — see "Going live" below for exactly what to add.

## Running it yourself

```bash
npm install
cp .env.example .env        # fill in JWT_SECRET at minimum
npm run db:setup            # migrate + seed
npm run dev
```

Visit `http://localhost:3000`, log in with the pre-filled demo credentials
(`demo@dunatour.com.br` / `demo1234`).

## Going live — what to plug in, in priority order

1. **`OPENAI_API_KEY`** — without it, `src/lib/ai.ts` falls back to a small
   keyword heuristic (works for demos, not for real customers). Add the key
   and it switches to real GPT-4o-mini classification/translation/drafting
   automatically — no code changes needed.
2. **WhatsApp Cloud API** — create a Meta app, get a phone number, set
   `WHATSAPP_TOKEN` + `WHATSAPP_VERIFY_TOKEN`, and store each company's
   `whatsappPhoneNumberId` in the `companies` table (multi-tenant: each
   company brings its own WhatsApp number). Point the Meta webhook at
   `POST /api/webhook/whatsapp`.
3. **Instagram DMs** — same Meta Graph API family. `src/app/api/webhook/
   instagram/route.ts` has the verification handshake wired; the POST
   handler has a `TODO` to normalize the payload into the shared
   classify -> booking -> reply pipeline (a few lines, same shape as the
   WhatsApp handler).
4. **Google Calendar sync** — currently availability lives in
   `availability_slots`, populated manually or by a seed/import script. To
   sync with a company's real Google Calendar: OAuth per company (store the
   refresh token on `companies.googleCalendarId` + a new token column),
   then have `findAvailability()` in `src/lib/booking.ts` cross-check free/
   busy via the Calendar API before offering a slot, and push confirmed
   reservations as calendar events.
5. **Google Business Profile** — messaging via Business Profile also rides
   the same "inbound message -> classify -> reply" shape; wire a webhook the
   same way as Instagram.
6. **Payments (deposit collection)** — `markDepositPaid()` in
   `src/lib/booking.ts` is ready to be called from a Stripe or Mercado Pago
   webhook once a Pix/card payment confirms; it flips the reservation to
   `confirmed` and the lead to `confirmed` in one place.
7. **Follow-up job** — `POST /api/jobs/follow-up` sends "How was your
   experience?" for any confirmed reservation whose date has passed.
   Schedule it (Vercel Cron, or any `cron` hitting the URL) and protect it
   with `CRON_SECRET` before enabling in production.

## Fonts note

This sandbox has no network access to Google Fonts, so the type system
(`--font-display` / `--font-body` / `--font-mono`) is wired via plain CSS
variables with system-font fallbacks (`src/app/layout.tsx`). In a real
deployment, load Fraunces, Public Sans, and IBM Plex Mono via
`next/font/google` (or self-host the files) — the variable names are
already threaded through every component, so it's a small, contained change.

## Multi-tenant -> SaaS roadmap (your "smart MVP" strategy)

The schema, auth, and every query are already multi-tenant, so going from
"one company" to "many companies signing themselves up" is additive, not a
rewrite:

- **V1 (today)**: one seeded company, you operate it directly
- **V2**: add a public `/signup` route that creates a `companies` row +
  first `users` row (reuse the same `bcrypt` + JWT flow already in
  `src/app/api/auth/login/route.ts`); add a plan-based usage limiter keyed
  off `companies.plan`; add Stripe/Mercado Pago subscription billing
  alongside the deposit-payment integration already scoped in step 6 above

## Project layout

```
src/
  db/
    schema.ts        multi-tenant Drizzle schema (companies, users, services,
                      drivers, availability_slots, leads, conversations,
                      messages, reservations, follow_ups)
    client.ts         SQLite/Drizzle client
    seed.ts           demo data
  lib/
    booking.ts        THE business rules -- availability, pricing, reservations
    ai.ts             THE ai layer -- classify, extract, translate, draft reply
    whatsapp.ts        WhatsApp Cloud API sender (text/location/image/document)
    tenant.ts / guard.ts   session signing + verification + page auth guard
    queries.ts         read-only data access for the admin screens
  app/
    login/            admin login
    dashboard/         Screen 1 -- leads today, confirmed, deposit pending, revenue
    conversations/     Screen 2 -- CRM board: new / negotiating / confirmed / canceled
    calendar/           Screen 3 -- slots, fill level, assigned driver
    services/           per-tour AI persona configuration
    api/
      webhook/whatsapp/  Meta webhook: verify (GET) + inbound pipeline (POST)
      webhook/instagram/ Meta webhook stub, same pipeline shape
      jobs/follow-up/    "how was your experience" cron endpoint
      auth/              login / logout
```
