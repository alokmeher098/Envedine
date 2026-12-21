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

## Hosting (VPS)

Runs on one Ubuntu 24.04 VPS: Node.js 22, PostgreSQL, Nginx + Let's Encrypt. Files are in `deploy/`:
`setup.sh` (one-time server setup), `deploy.sh` (migrate + build + restart), `backup.sh` (daily `pg_dump`,
14 days), `envedine.service` (systemd), `nginx.conf`. `.github/workflows/deploy.yml` deploys `main` over
SSH using the `VPS_HOST` and `VPS_SSH_KEY` secrets. Step-by-step: `docs/VPS-SETUP.md`.
