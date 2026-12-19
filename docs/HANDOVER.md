# Envedine: handover notes for the next Claude session

Read this first. It sums up how the owner works and where the project stands.

## The owner
- Non-technical, works from a phone. Keep replies short and simple. Say "website", not "app".
- Low on credits: do work in one go, avoid long test loops.
- Give a brief summary after finishing each piece of work.

## Hard rules
- **Never update Netlify unless the owner says so.** All work goes to the `dev` branch only.
- When the owner says "update Netlify": merge `dev` into `main` and push. Netlify then runs
  `node scripts/migrate.mjs && npm run build` (database update + build).
- **Netlify credits ran out (0.2 left, December 2026).** Wait for "credits back, update Netlify"
  before merging to main. The last splash fix (commit af8a939) was pushed to main but may not
  have been built yet.
- No pull requests unless asked. No third-party services. Don't copy other companies' designs.
- Before committing, run `git checkout -- tsconfig.tsbuildinfo`.
- The owner must still set `APP_URL` in Netlify to https://envedine.netlify.app.

## Where things live
- Code: GitHub `alokmeher098/Envedine` (work on `dev`; `main` = live).
- Website: https://envedine.netlify.app (Netlify).
- Database: Supabase project `qr-menu-test` (id `abxyuyvyzeyxvltqmgys`), PostgreSQL.
  Each restaurant has its own schema. `db/tenant.sql` (placeholders `{{S}}`, `{{X}}`) and
  `db/platform.sql`, applied by `scripts/migrate.mjs`.
- Stack: Next.js 15 + `pg`. Restaurant screens are plain HTML/JS in `app-src/`
  (`admin.html`, `kitchen.html`, `waiter.html`, `menu.html`, `js/store.js`, `js/ui.js`, `js/ai.js`).
  After changing them run `npm run build`.
- RPC route `app/api/r/[slug]/rpc/[fn]/route.ts` has an `ALLOWED` list and rate `LIMITS`.
- Demo (no login, browser storage): `/demo/admin.html` (PIN 1234, manager 5555, cashier 7777),
  `/demo/kitchen.html` (1111), `/demo/waiter.html` (2222). Add `?plan=cart|starter|growth|pro`.

## Plans
- Food Cart ₹399/mo (₹3,999/yr), Starter ₹999 (₹9,999), Growth ₹1,999 (₹19,999), Pro ₹2,499 (₹24,999).
  2nd outlet onwards 10% off (`lib/plans.ts`). Prices exclude GST.
- Food Cart only: pay first (kitchen checks UPI/cash), TA-n tokens, cancel within 2 minutes of paying
  with cash refund, open/closed switch, unpaid-order limit set by the owner (default 10),
  walk-in and sold-out on the kitchen screen, Eat here / Pack for home.
- Starter/Growth/Pro: the owner panel is for tracking only (no POS or Tables). Billing lives in the
  Cashier and Manager panels (`admin.html?as=cashier` / `?as=manager`); the owner can open them with
  the owner PIN to cover a shift. Starter has one "Cashier & manager" login.
- Panels and team logins per plan come from `TEAM` in `lib/plans.ts` (`DB.teamLimit()` in the browser).

## Recent design work (all on dev; most is live)
- Owner/manager/cashier panels: Envedine logo tile (top-left), rounded icon sidebar on wide screens,
  floating top bar with live day/date/time, separate floating Envi bar, greeting, number tiles with
  change chips, "Envi brief" card with role-based next steps. Icons are hand-drawn SVGs that draw in,
  wiggle on hover and pulse when active (`UI.icon` in `js/ui.js`).
- Owner can pick the panel (top bar) colour in Settings → Brand (`panel_color` column, `UI.panelColor`).
- Website: plan cards with an arrow that opens the feature list, 2×2 grid, tapped card highlighted.
  Splash plays on every open/reload (not on internal links) and waits until the page is visible.

## Ideas discussed, not done
- Moving off Netlify to a VPS (Hostinger KVM 1/2, Ubuntu 24.04, India location) with a domain
  (envedine.com). Owner paused this. Database stays on Supabase.
- Auto-deploy from GitHub to a VPS with GitHub Actions (owner adds server secrets in GitHub).
