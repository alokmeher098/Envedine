# Envedine: handover notes for the next Claude session

Read this first. It sums up how the owner works and where the project stands.

## The owner
- Non-technical, works from a phone. Keep replies short and simple. Say "website", not "app".
- Low on credits: do work in one go, avoid long test loops.
- Give a brief summary after finishing each piece of work.

## Hard rules
- **Never put changes live unless the owner says so.** All work goes to the `dev` branch only;
  `main` is what goes live. Any push to `main` needs the owner's clear OK.
- Deploy steps on any server: `node scripts/migrate.mjs && npm run build` (database update + build),
  then `npm start` (Node 22).
- No pull requests unless asked. No third-party services. Don't copy other companies' designs.
- Before committing, run `git checkout -- tsconfig.tsbuildinfo`.
- Never ask the owner to paste passwords or keys in chat.
- Food Cart features apply only to the ₹399 plan. All icons are dynamic (`UI.icon`).
- The owner never wants to switch panels during shop time.

## Current status (December 2026): moving to a VPS
- Netlify and Supabase were removed by the owner. They held only test data (1 test restaurant).
  The website is offline until the VPS is ready.
- Next: the owner buys a Hostinger KVM 2 VPS (India, Ubuntu 24.04, no control panel) and a domain
  (e.g. envedine.com), points `@` and `www` A records to the VPS IP, then follows `docs/VPS-SETUP.md`.
- Ready (on dev, Dec 2026): `deploy/setup.sh` installs Node 22, PostgreSQL + pgcrypto, Nginx,
  Let's Encrypt, firewall, systemd service, daily `pg_dump` (14 days) and an SSH key for
  GitHub Actions (`.github/workflows/deploy.yml`, deploys `main` only; secrets `VPS_HOST`, `VPS_SSH_KEY`).
  Server paths: code `/opt/envedine/app` (user `envedine`), settings `/etc/envedine/env`,
  backups `/var/backups/envedine`. Netlify/Supabase code removed (no standalone output).
- setup.sh downloads from `main`, so dev must be merged to main (owner's OK) before the VPS setup.
  It is untested on a real server: watch the first run.

## Where things live
- Code: GitHub `alokmeher098/Envedine` (work on `dev`; `main` = live).
- Database: PostgreSQL. Each restaurant has its own schema. `db/tenant.sql` (placeholders `{{S}}`,
  `{{X}}`) and `db/platform.sql`, applied by `scripts/migrate.mjs`.
- Stack: Next.js 15 + `pg`. Restaurant screens are plain HTML/JS in `app-src/`
  (`admin.html`, `kitchen.html`, `waiter.html`, `menu.html`, `js/store.js`, `js/ui.js`, `js/ai.js`).
  After changing them run `npm run build`.
- RPC route `app/api/r/[slug]/rpc/[fn]/route.ts` has an `ALLOWED` list and rate `LIMITS`.
- Demo (no login, browser storage): `/demo/admin.html` (PIN 1234, manager 5555, cashier 7777),
  `/demo/kitchen.html` (1111), `/demo/waiter.html` (2222). Add `?plan=cart|starter|growth|pro`.

## Envi (chat helper, `app-src/js/ai.js`)
- Guests order from the chat: dish cards with Full/Half, Add and − 1 +, a green cart bar, and typed commands
  ("add 2 butter naan", "remove ...", "show my cart"). It uses the menu page's own cart through `EDAI.mount({qty, change,
  cart, openCart})`; the page calls `EDAI.cartChanged()`. Envi never places an order by itself: the guest taps Place order.
- Understands English, Hinglish, Hindi script (`HINDI` list) and one-letter spelling mistakes. Replies are in English.
- `fit()` keeps the chat above the phone keyboard.

## Group orders, dish notes, reorder (guest menu)
- Dine-in tables on Starter, Growth and Pro. `qm_group_start/join/leave`, tables `qm_groups` and `qm_group_members` (member id =
  that phone's secret key, never shown to others). 6-digit code, ends when the table is paid/closed or after 8 hours.
- `#orders` page in `menu.html`: orders per person, all dishes, bill, ask for the bill, order again. Dish note = `items[].note`
  (`UI.lnote` shows it on kitchen, waiter, admin and KOT). The owner asked: add features, keep the existing design.

## Billing without internet (admin page, Starter and up)
- `public/sw.js` opens `/r/<slug>/admin.html` from the device's own copy; `store.js` keeps a snapshot (`qm-snap-<slug>`) and a list of
  offline work (`qm-off-<slug>`). `either(normal, local)` picks the way. Sent by `qm_offline_sync` in order; ids come from the device,
  so nothing is saved twice. Works after the screen was opened once with internet on that device and browser (needs HTTPS).
- Each device has its own bill series (F1-1, F1-2 ...; `qm_bills.series`), the main series keeps no gaps. Offline takeaway tokens are 9xxx.
- Not offline: loyalty, split/move, deleting bills, closing a table by hand, reports, menu changes, kitchen/waiter screens, QR menu.

## Security rules (review Dec 2026, keep these true)
- Escape every stored text with `esc()` before it goes into HTML, including short ones (unit, currency).
- Super-admin rights need the email AND `SUPERADMIN_KEY` (`canManage` is async and checks both).
- PIN limits per network: 10 wrong in 15 min, 40 in a day (`qm_pin_who`). IPv6 is counted per /64 (`clientIp`).
  The owner signed in on the website is never locked out.
- Order steps are checked in `qm_update_order`; on Food Cart only `qm_cart_paid` releases an unpaid QR order.
- `/account/security` has change password (logs out other devices). There is no "forgot password" yet: it needs
  the mail server. Emails are not verified at sign-up yet for the same reason.
- `db/tenant.sql` changes reach existing restaurants through `node scripts/migrate.mjs`.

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

## Recent design work (all on dev and main)
- Owner/manager/cashier panels: Envedine logo tile (top-left), rounded icon sidebar on wide screens,
  floating top bar with live day/date/time, separate floating Envi bar, greeting, number tiles with
  change chips, "Envi brief" card with role-based next steps. Icons are hand-drawn SVGs that draw in,
  wiggle on hover and pulse when active (`UI.icon` in `js/ui.js`).
- Owner can pick the panel (top bar) colour in Settings → Brand (`panel_color` column, `UI.panelColor`).
- Website: plan cards with an arrow that opens the feature list, 2×2 grid, tapped card highlighted.
  Splash plays on every open/reload (not on internal links) and waits until the page is visible.

## Ideas for later
- Growth: bigger VPS first, then 2+ servers behind a load balancer; Redis only at hundreds of busy restaurants.
- Screens poll every 3–5 s (`startPolling` in `store.js`); poll less when idle.
