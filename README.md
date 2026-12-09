# Envedine

**Every order, straight to the kitchen.**

QR menu and ordering, kitchen and waiter screens, GST billing with UPI, stock with recipes, expenses, staff attendance and monthly reports for restaurants and cafes, sold as a subscription (Starter ₹999, Growth ₹1,999, Pro ₹2,499 per month; 14-day free trial).

## How it is built

| Part | What |
|---|---|
| Website, sign-up, owner account, billing, super-admin | Next.js 15 (React, TypeScript) in `app/` and `components/` |
| Restaurant screens (guest menu, kitchen, waiter, admin) | Plain HTML/JS in `app-src/`, served per restaurant at `/r/<restaurant>/…` |
| Backend API | Next.js route handlers in `app/api/` |
| Database | PostgreSQL. Platform tables in `db/platform.sql`; each restaurant gets its own schema from `db/tenant.sql` |

Each restaurant's data lives in its own Postgres schema. Every staff action is checked by PIN inside the database; the API adds the subscription check, plan limits and the owner's website login.

## Run locally

```
cp .env.example .env.local      # set DATABASE_URL to a local Postgres
npm install
npm run db:migrate              # safe to run any time
npm run dev
```

Sign up at http://localhost:3000/signup with an email listed in `SUPERADMIN_EMAILS` to get the super-admin page.

## Privacy and legal (India)

Built for the Digital Personal Data Protection Act, 2023 and DPDP Rules, 2025: itemised privacy notice, separate optional consent, consent records, self-service data download, correction, consent withdrawal and account erasure, grievance requests with a 30-day reply log, guest names removed after 90 days, a one-year security log, and Grievance Officer details on the website. Bills follow GST rules (tax invoice / bill of supply, CGST + SGST, SAC 996331) and show the FSSAI licence number.

Have a lawyer review the Terms, Privacy notice and Refund policy before launch.

## Hosting on Netlify + Supabase (testing)

1. Supabase: nothing to run by hand. Every Netlify build runs `scripts/migrate.mjs` first.
2. Netlify: import the repo; set `DATABASE_URL` (Supabase *Transaction pooler* link, port 6543),
   `APP_URL`, `SUPERADMIN_EMAILS`, `SUPERADMIN_KEY` (16+ characters), `ENVEDINE_UPI_ID`, `COMPANY_NAME`.
3. After changing a variable, deploy again so the website picks it up.
