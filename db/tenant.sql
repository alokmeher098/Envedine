-- Envedine: tables and functions for ONE restaurant.
-- scripts/migrate.mjs runs this once per restaurant, with {{S}} replaced by that restaurant's
-- schema (e.g. r_ab12cd34) and {{X}} by the schema that holds pgcrypto. Safe to run again.
--
-- Only the Envedine server connects to the database. It checks the restaurant's subscription,
-- then calls these functions. Staff actions need a PIN (owner, manager, cashier, kitchen);
-- the owner signed in on the website is passed in as envedine.owner = '1'.

create schema if not exists {{S}};

-- ---------------------------------------------------------------- tables
create table if not exists {{S}}.qm_settings (
  id int primary key default 1 check (id = 1),
  name text not null default 'My Restaurant' check (char_length(name) between 1 and 80),
  tagline text not null default '' check (char_length(tagline) <= 80),
  logo text not null default '' check (char_length(logo) <= 400000),
  color text not null default '#17171c' check (color ~ '^#[0-9a-fA-F]{6}$'),
  currency text not null default '₹' check (char_length(currency) <= 4),
  address text not null default '' check (char_length(address) <= 160),
  phone text not null default '' check (char_length(phone) <= 30),
  gstin text not null default '' check (char_length(gstin) <= 15),
  fssai text not null default '' check (char_length(fssai) <= 20),
  gst_rate numeric(5,2) not null default 5 check (gst_rate between 0 and 28),
  upi_id text not null default '' check (char_length(upi_id) <= 60),
  upi_name text not null default '' check (char_length(upi_name) <= 60),
  bill_footer text not null default 'Thank you! Visit again.' check (char_length(bill_footer) <= 120),
  tables int not null default 10 check (tables between 1 and 200),
  tz text not null default 'Asia/Kolkata',
  kitchen_pin_hash text not null,
  admin_pin_hash text not null,
  bill_counter int not null default 0,
  settings_version int not null default 1,
  menu_version int not null default 1
);

create table if not exists {{S}}.qm_items (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 300),
  category text not null default 'Menu' check (char_length(category) between 1 and 40),
  price numeric(10,2) not null check (price >= 0),
  veg boolean not null default true,
  bestseller boolean not null default false,
  available boolean not null default true,
  prep int not null default 10 check (prep between 1 and 120),
  emoji text not null default '' check (char_length(emoji) <= 8),
  photo text not null default '' check (char_length(photo) <= 400000),
  sort int not null default 0
);

create table if not exists {{S}}.qm_orders (
  id uuid primary key default gen_random_uuid(),
  number int not null,
  table_no text not null check (char_length(table_no) between 1 and 12),
  name text not null default '' check (char_length(name) <= 40),
  note text not null default '' check (char_length(note) <= 300),
  items jsonb not null,
  subtotal numeric(10,2) not null,
  status text not null default 'placed' check (status in ('pending','placed','preparing','ready','served','rejected')),
  prep_minutes int,
  eta timestamptz,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  ready_at timestamptz,
  served_at timestamptz,
  bill_id uuid
);
create index if not exists qm_orders_created on {{S}}.qm_orders (created_at desc);
create index if not exists qm_orders_table_open on {{S}}.qm_orders (table_no) where bill_id is null;

create table if not exists {{S}}.qm_bills (
  id uuid primary key default gen_random_uuid(),
  number int not null,
  table_no text not null,
  order_ids jsonb not null,
  lines jsonb not null,
  subtotal numeric(10,2) not null,
  discount numeric(10,2) not null default 0,
  taxable numeric(10,2) not null,
  gst_rate numeric(5,2) not null,
  cgst numeric(10,2) not null,
  sgst numeric(10,2) not null,
  round_off numeric(10,2) not null,
  total numeric(10,2) not null,
  customer text not null default '' check (char_length(customer) <= 60),
  status text not null default 'unpaid' check (status in ('unpaid','paid','cancelled')),
  method text not null default '',
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists qm_bills_created on {{S}}.qm_bills (created_at desc);

create table if not exists {{S}}.qm_feedback (
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique references {{S}}.qm_orders(id) on delete set null,
  table_no text not null default '',
  food int not null check (food between 1 and 5),
  service int not null check (service between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists qm_feedback_created on {{S}}.qm_feedback (created_at desc);

create table if not exists {{S}}.qm_calls (
  id uuid primary key default gen_random_uuid(),
  table_no text not null check (char_length(table_no) between 1 and 12),
  type text not null check (type in ('waiter','water','bill','cutlery')),
  created_at timestamptz not null default now(),
  done boolean not null default false
);
-- Guests can also ask for cutlery and plates.
alter table {{S}}.qm_calls drop constraint if exists qm_calls_type_check;
alter table {{S}}.qm_calls add constraint qm_calls_type_check check (type in ('waiter','water','bill','cutlery'));

create table if not exists {{S}}.qm_pin_fails (at timestamptz not null default now());

-- columns added in later versions (safe to run again)
alter table {{S}}.qm_settings add column if not exists manager_pin_hash text not null default '';
alter table {{S}}.qm_settings add column if not exists cashier_pin_hash text not null default '';
-- Pro plan: halls (AC, Rooftop, Family…). Each hall numbers its own tables: table AC-3 is table 3 of the AC hall.
alter table {{S}}.qm_settings add column if not exists halls jsonb not null default '[]'::jsonb;
alter table {{S}}.qm_items add column if not exists recipe jsonb not null default '[]'::jsonb;
-- orders that existed before stock tracking count as already taken from stock
alter table {{S}}.qm_orders add column if not exists stock_done boolean not null default true;
-- set when the guest cancels their own order (before the kitchen starts cooking)
alter table {{S}}.qm_orders add column if not exists cancelled_at timestamptz;
-- Food Cart: how many unpaid QR orders may wait at once (set by the owner)
alter table {{S}}.qm_settings add column if not exists unpaid_max int not null default 10;
-- Owner's colour for the panels' top bar ('' = the plan's own colour).
alter table {{S}}.qm_settings add column if not exists panel_color text not null default '' check (panel_color = '' or panel_color ~ '^#[0-9a-fA-F]{6}$');
-- Food Cart: a guest who cancels within 2 minutes of paying gets this much back in cash
alter table {{S}}.qm_orders add column if not exists refund_due numeric(10,2);
alter table {{S}}.qm_orders add column if not exists refunded_at timestamptz;
-- Food Cart: the owner marks the cart open when it is set up and closed when packing up
alter table {{S}}.qm_settings add column if not exists cart_open boolean not null default false;
alter table {{S}}.qm_settings add column if not exists cart_open_at timestamptz;
alter table {{S}}.qm_orders alter column stock_done set default false;
-- 'pending' = a QR order waiting for staff to confirm it before the kitchen sees it (stops fake orders from a photo of the QR code)
alter table {{S}}.qm_settings add column if not exists confirm_orders boolean not null default true;
alter table {{S}}.qm_orders drop constraint if exists qm_orders_status_check;
alter table {{S}}.qm_orders add constraint qm_orders_status_check check (status in ('pending','placed','preparing','ready','served','rejected'));
drop function if exists {{S}}.qm_place_order(text, jsonb, text, text);
-- Loyalty points (Pro plan): the guest gives their mobile number at billing and earns 1 point when the bill is
-- paid (at most 1 a day). At loyalty_goal points the reward set by the manager unlocks and can be used on a bill.
alter table {{S}}.qm_settings add column if not exists loyalty_on boolean not null default false;
alter table {{S}}.qm_settings add column if not exists loyalty_goal int not null default 3 check (loyalty_goal between 2 and 20);
alter table {{S}}.qm_settings add column if not exists loyalty_pct numeric(5,2) not null default 10 check (loyalty_pct between 0 and 100);
alter table {{S}}.qm_settings add column if not exists loyalty_text text not null default '' check (char_length(loyalty_text) <= 60);
alter table {{S}}.qm_bills add column if not exists phone text not null default '' check (phone = '' or phone ~ '^[6-9][0-9]{9}$');
alter table {{S}}.qm_bills add column if not exists reward text not null default '' check (char_length(reward) <= 80);
alter table {{S}}.qm_bills add column if not exists points int;
create table if not exists {{S}}.qm_customers (
  phone text primary key check (phone ~ '^[6-9][0-9]{9}$'),
  points int not null default 0 check (points >= 0),
  visits int not null default 0,
  last_visit date,
  created_at timestamptz not null default now()
);
drop function if exists {{S}}.qm_create_bill(text, text, numeric, text);
-- Today's special: the day a dish is the special. It stops being special by itself the next day.
alter table {{S}}.qm_items add column if not exists special_day date;
-- Half plate: null = this dish has no half plate.
alter table {{S}}.qm_items add column if not exists half_price numeric(10,2) check (half_price is null or half_price >= 0);
-- Quantity of each plate, shown to guests, e.g. "8 pcs" / "4 pcs" or "500 ml" / "250 ml".
alter table {{S}}.qm_items add column if not exists full_qty text not null default '' check (char_length(full_qty) <= 30);
alter table {{S}}.qm_items add column if not exists half_qty text not null default '' check (char_length(half_qty) <= 30);
alter table {{S}}.qm_items drop constraint if exists qm_items_full_qty_check, drop constraint if exists qm_items_half_qty_check;
alter table {{S}}.qm_items add constraint qm_items_full_qty_check check (char_length(full_qty) <= 30), add constraint qm_items_half_qty_check check (char_length(half_qty) <= 30);
-- Table service: QR orders are only accepted from a table that staff (cashier or manager) have opened
-- because guests sat down there. When the guests leave, staff close it again.
alter table {{S}}.qm_settings add column if not exists table_service boolean not null default true;
create table if not exists {{S}}.qm_open_tables (
  table_no text primary key check (char_length(table_no) between 1 and 12),
  opened_at timestamptz not null default now(),
  opened_by text not null default '' check (char_length(opened_by) <= 80)
);

-- Group order: friends at one table order from their own phones, see each other's dishes and get one bill.
-- A member's id is their secret key (only their phone knows it); others only see the member number and name.
create table if not exists {{S}}.qm_groups (
  id uuid primary key default gen_random_uuid(),
  table_no text not null check (char_length(table_no) between 1 and 12),
  code text not null check (code ~ '^[0-9]{6}$'),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists qm_groups_table on {{S}}.qm_groups (table_no) where closed_at is null;
create table if not exists {{S}}.qm_group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references {{S}}.qm_groups(id) on delete cascade,
  no int not null,
  name text not null check (char_length(name) between 1 and 40),
  left_at timestamptz,
  created_at timestamptz not null default now(),
  unique (group_id, no)
);
alter table {{S}}.qm_orders add column if not exists group_id uuid;
alter table {{S}}.qm_orders add column if not exists group_no int;
create index if not exists qm_orders_group on {{S}}.qm_orders (group_id) where group_id is not null;
-- Billing without internet: each billing device has its own bill series (F1, F2, ...), so numbers never clash with
-- the main series or another device. GST allows several series. Such a bill is shown as F1-7.
alter table {{S}}.qm_settings add column if not exists offline_series int not null default 0;
alter table {{S}}.qm_bills add column if not exists series text not null default '' check (series ~ '^(F[0-9]{1,4})?$');
alter table {{S}}.qm_bills add column if not exists price_check boolean not null default false; -- an offline price was not the menu price
create unique index if not exists qm_bills_series on {{S}}.qm_bills (series, number) where series <> '';
drop function if exists {{S}}.qm_place_order(text, jsonb, text, text, text, uuid);
drop function if exists {{S}}.qm_create_bill(text, text, numeric, text, text, boolean);
-- These two got a new last argument (the group member's key).
drop function if exists {{S}}.qm_place_order(text, jsonb, text, text, text);
drop function if exists {{S}}.qm_guest(jsonb);

-- Team: each person has their own name and PIN, and the owner picks which panels they may open
-- (kitchen, waiter, cashier, manager). PINs are found by a keyed hash, so checking is quick.
alter table {{S}}.qm_settings add column if not exists pin_secret text not null default encode({{X}}.gen_random_bytes(16), 'hex');
create table if not exists {{S}}.qm_members (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  pin_key text not null unique,
  panels text[] not null check (panels <@ array['kitchen','waiter','cashier','manager']::text[] and cardinality(panels) > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
-- Staff who joined with their own Envedine account have no PIN: their pin_key is 'acct:<account id>'.
alter table {{S}}.qm_members add column if not exists account_id uuid;
-- The single shared kitchen, manager and cashier PINs are replaced by team members.
alter table {{S}}.qm_settings add column if not exists team_ready boolean not null default false;
update {{S}}.qm_settings set manager_pin_hash = '', cashier_pin_hash = '', team_ready = true where not team_ready;
-- One PIN per screen, set by the owner in Admin -> Settings: kitchen and waiter (the owner PIN opens admin only).
alter table {{S}}.qm_settings add column if not exists waiter_pin_hash text not null default '';
alter table {{S}}.qm_settings add column if not exists screen_pins_ready boolean not null default false;
update {{S}}.qm_settings set kitchen_pin_hash = '', waiter_pin_hash = '', screen_pins_ready = true where not screen_pins_ready;
-- Wrong PINs are counted per network (IP), so one person cannot lock out the whole restaurant.
alter table {{S}}.qm_pin_fails add column if not exists ip text not null default '';
-- Logos and dish photos must be images stored in the database (no links to other websites).
update {{S}}.qm_settings set logo = '' where logo <> '' and logo !~ '^data:image/(png|jpeg|webp|gif);base64,';
update {{S}}.qm_items set photo = '' where photo <> '' and photo !~ '^data:image/(png|jpeg|webp|gif);base64,';

create table if not exists {{S}}.qm_stock (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  unit text not null default 'pcs' check (char_length(unit) between 1 and 10),
  qty numeric(12,3) not null default 0,
  low_at numeric(12,3) not null default 0 check (low_at >= 0),
  full_at numeric(12,3) not null default 0 check (full_at >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists {{S}}.qm_stock_log (
  id uuid primary key default gen_random_uuid(),
  stock_id uuid not null references {{S}}.qm_stock(id) on delete cascade,
  change numeric(12,3) not null,
  qty_after numeric(12,3) not null,
  kind text not null check (kind in ('buy','use','count','sale','new')),
  note text not null default '' check (char_length(note) <= 120),
  at timestamptz not null default now()
);
create index if not exists qm_stock_log_at on {{S}}.qm_stock_log (at desc);

create table if not exists {{S}}.qm_expenses (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  title text not null check (char_length(title) between 1 and 80),
  category text not null default 'Other' check (char_length(category) between 1 and 30),
  amount numeric(10,2) not null check (amount >= 0),
  created_at timestamptz not null default now()
);
create index if not exists qm_expenses_day on {{S}}.qm_expenses (day desc);

create table if not exists {{S}}.qm_staff (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  role text not null default '' check (char_length(role) <= 30),
  shift text not null default '' check (char_length(shift) <= 30),
  phone text not null default '' check (char_length(phone) <= 20),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists {{S}}.qm_attendance (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references {{S}}.qm_staff(id) on delete cascade,
  day date not null,
  status text not null check (status in ('present','half','absent','leave')),
  at timestamptz not null default now(),
  unique (staff_id, day)
);
create index if not exists qm_attendance_day on {{S}}.qm_attendance (day desc);


-- ---------------------------------------------------------------- helpers (not callable from the website)
-- Which login a PIN belongs to: 'owner', 'manager', 'cashier' or 'kitchen'; or '!wrong', '!locked', '!setup'.
-- A wrong PIN is recorded; after 10 in 15 minutes every PIN is refused for a while.
create or replace function {{S}}.qm_pin_key(p text)
returns text language sql stable security definer set search_path = '' as $$
  select encode({{X}}.hmac(p, (select pin_secret from {{S}}.qm_settings where id = 1), 'sha256'), 'hex');
$$;

-- A team member follows the restaurant's plan (set by the server for every request): only the first
-- envedine.team_max people (oldest first; 0 = no limit) can sign in, and only with the panels the plan includes.
create or replace function {{S}}.qm_member_who(m {{S}}.qm_members)
returns text language plpgsql stable security definer set search_path = '' as $$
declare mx int := coalesce(nullif(current_setting('envedine.team_max', true), '')::int, 0);
        ok text[] := string_to_array(coalesce(nullif(current_setting('envedine.team_panels', true), ''), 'kitchen,waiter,cashier,manager'), ',');
        pan text[];
begin
  if mx > 0 and (select count(*) from {{S}}.qm_members t where (t.created_at, t.id) < (m.created_at, m.id)) >= mx then return '!plan'; end if;
  select coalesce(array_agg(x), '{}') into pan from unnest(m.panels) x where x = any(ok);
  if cardinality(pan) = 0 then return '!plan'; end if;
  return 'm:' || array_to_string(pan, ',');
end $$;

-- Team members come back as 'm:<their panels>', e.g. 'm:kitchen,waiter'.
create or replace function {{S}}.qm_pin_who(p_pin text)
returns text language plpgsql security definer set search_path = '' as $$
declare s {{S}}.qm_settings; p text := coalesce(p_pin, ''); m {{S}}.qm_members;
begin
  select * into s from {{S}}.qm_settings where id = 1;
  if not found then return '!setup'; end if;
  -- Staff signed in with their own Envedine account (approved by the owner) need no PIN.
  if p = '' and coalesce(current_setting('envedine.staff', true), '') <> '' then
    select * into m from {{S}}.qm_members where id = current_setting('envedine.staff', true)::uuid and active;
    if found then
      perform set_config('envedine.member', m.name, true);
      return {{S}}.qm_member_who(m);
    end if;
  end if;
  -- No PIN typed: refused, but not counted as a guess.
  if p = '' then return '!wrong'; end if;
  -- Stops guessing: 10 wrong PINs in 15 minutes or 40 in a day lock that network; 300 in 15 minutes from everywhere
  -- lock all. The owner signed in on the website is never locked out, so nobody can shut them out on purpose.
  if coalesce(current_setting('envedine.owner', true), '') <> '1' and (
     (select count(*) from {{S}}.qm_pin_fails where at > now() - interval '1 day' and ip = coalesce(current_setting('envedine.ip', true), '')) >= 40
     or (select count(*) from {{S}}.qm_pin_fails where at > now() - interval '15 minutes' and ip = coalesce(current_setting('envedine.ip', true), '')) >= 10
     or (select count(*) from {{S}}.qm_pin_fails where at > now() - interval '15 minutes') >= 300) then return '!locked'; end if;
  if p <> '' then
    if s.admin_pin_hash = {{X}}.crypt(p, s.admin_pin_hash) then return 'owner'; end if;
    if s.kitchen_pin_hash <> '' and s.kitchen_pin_hash = {{X}}.crypt(p, s.kitchen_pin_hash) then
      perform set_config('envedine.member', 'Kitchen', true); return 'm:kitchen';
    end if;
    if s.waiter_pin_hash <> '' and s.waiter_pin_hash = {{X}}.crypt(p, s.waiter_pin_hash) then
      perform set_config('envedine.member', 'Waiter', true); return 'm:waiter';
    end if;
    select * into m from {{S}}.qm_members where pin_key = {{S}}.qm_pin_key(p) and active;
    if found then
      perform set_config('envedine.member', m.name, true);
      return {{S}}.qm_member_who(m);
    end if;
  end if;
  insert into {{S}}.qm_pin_fails (ip) values (left(coalesce(current_setting('envedine.ip', true), ''), 60));
  delete from {{S}}.qm_pin_fails where at < now() - interval '1 day';
  return '!wrong';
end $$;

-- Does login w have permission p_need?  kitchen: any login · billing: owner, manager, cashier ·
-- manage: owner, manager · admin: owner only.
create or replace function {{S}}.qm_can(w text, p_need text)
returns boolean language sql immutable set search_path = '' as $$
  select case when w = 'owner' then true
              when w like 'm:%' then case p_need when 'kitchen' then true
                                                 when 'billing' then w ~ '(cashier|manager)'
                                                 when 'manage' then w ~ 'manager'
                                                 else false end
              else false end;
$$;

-- The admin-page role of a login: owner, manager, cashier, or kitchen (no admin page).
create or replace function {{S}}.qm_role(w text)
returns text language sql immutable set search_path = '' as $$
  select case when w = 'owner' then 'owner' when w ~ 'manager' then 'manager' when w ~ 'cashier' then 'cashier' else 'kitchen' end;
$$;

-- Returns null when the PIN may do p_role (kitchen, billing, manage or admin), otherwise an error message. It never raises an error,
-- so a wrong attempt stays recorded.
create or replace function {{S}}.qm_pin_error(p_role text, p_pin text)
returns text language plpgsql security definer set search_path = '' as $$
declare w text := {{S}}.qm_pin_who(p_pin);
begin
  if w = '!setup' then return 'The restaurant is not set up yet.'; end if;
  if w = '!locked' then return 'Too many wrong PINs. Please wait 15 minutes, or ask the owner.'; end if;
  if w = '!wrong' then return 'Wrong PIN.'; end if;
  if w = '!plan' then return 'Your login is paused: the restaurant''s plan has fewer team places. Please ask the owner.'; end if;
  if {{S}}.qm_can(w, p_role) then return null; end if;
  return 'Your login cannot do this. Please ask the owner.';
end $$;

-- Only images stored in the database are kept; links to other websites are dropped.
create or replace function {{S}}.qm_img(x text)
returns text language sql immutable set search_path = '' as $$
  select case when coalesce(x, '') ~ '^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$' then x else '' end;
$$;

create or replace function {{S}}.qm_settings_json()
returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(s) - 'kitchen_pin_hash' - 'admin_pin_hash' - 'manager_pin_hash' - 'cashier_pin_hash' - 'waiter_pin_hash' - 'bill_counter' - 'id' - 'pin_secret' - 'team_ready' - 'screen_pins_ready' - 'offline_series'
         || jsonb_build_object('now', now(), 'has_manager', s.manager_pin_hash <> '', 'has_cashier', s.cashier_pin_hash <> '', 'has_kitchen', s.kitchen_pin_hash <> '', 'has_waiter', s.waiter_pin_hash <> '')
  from {{S}}.qm_settings s where id = 1;
$$;

create or replace function {{S}}.qm_versions()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('sv', settings_version, 'mv', menu_version, 'now', now()) from {{S}}.qm_settings where id = 1;
$$;

-- ---------------------------------------------------------------- guest functions
create or replace function {{S}}.qm_public()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce({{S}}.qm_settings_json(), jsonb_build_object('error', 'not_setup'));
$$;

create or replace function {{S}}.qm_menu()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(i) - 'recipe' order by i.sort, i.name), '[]'::jsonb) from {{S}}.qm_items i;
$$;

-- Guest orders wait for staff to confirm them (when the restaurant has this on). Orders sent by staff
-- (with a valid PIN, or the owner signed in) go straight to the kitchen.
create or replace function {{S}}.qm_place_order(p_table text, p_items jsonb, p_note text, p_name text, p_pin text default '', p_me uuid default null, p_op uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare gm {{S}}.qm_group_members; ln text; s {{S}}.qm_settings; it {{S}}.qm_items; e jsonb; q int; lines jsonb := '[]'::jsonb; sub numeric := 0; num int; o {{S}}.qm_orders; st text := 'placed'; staff boolean;
begin
  select * into s from {{S}}.qm_settings where id = 1;
  if not found then return jsonb_build_object('error', 'The restaurant is not set up yet.'); end if;
  p_table := btrim(coalesce(p_table, ''));
  if p_table = '' or char_length(p_table) > 12 then return jsonb_build_object('error', 'Please enter your table number.'); end if;
  -- "TA" = a takeaway / food cart QR: give the order the next token number of the day (TA-1, TA-2, ...).
  if upper(p_table) = 'TA' then
    perform pg_advisory_xact_lock(hashtext('{{S}}.ta-token'));
    select 'TA-' || (coalesce(max(substring(table_no from 4)::int), 0) + 1) into p_table from {{S}}.qm_orders
     where table_no ~ '^TA-[0-9]{1,6}$' and table_no !~ '^TA-9[0-9]{3}$' and (created_at at time zone coalesce(s.tz, 'Asia/Kolkata'))::date = (now() at time zone coalesce(s.tz, 'Asia/Kolkata'))::date;
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then return jsonb_build_object('error', 'Your cart is empty.'); end if;
  if jsonb_array_length(p_items) > 50 then return jsonb_build_object('error', 'Too many different dishes in one order.'); end if;
  -- p_op: the order id chosen by a staff screen, so an order sent again after a lost connection is not saved twice.
  staff := ((coalesce(p_pin, '') <> '' or (p_op is not null and coalesce(current_setting('envedine.staff', true), '') <> '')) and {{S}}.qm_pin_error('kitchen', p_pin) is null);
  if staff and p_op is not null then
    select * into o from {{S}}.qm_orders where id = p_op;
    if found then return to_jsonb(o); end if;
  end if;
  if s.table_service and not staff and p_table !~ '^TA-' and not exists (select 1 from {{S}}.qm_open_tables where table_no = p_table) then
    return jsonb_build_object('error', 'Table ' || p_table || ' is not open for orders yet. Please ask a staff member to start your table.');
  end if;
  -- Ordering in a group: only while it is running and only at the group's own table. Otherwise it is a normal order.
  if p_me is not null and not staff then
    select m.* into gm from {{S}}.qm_group_members m join {{S}}.qm_groups g on g.id = m.group_id
     where m.id = p_me and m.left_at is null and g.closed_at is null and g.created_at > now() - interval '8 hours' and g.table_no = p_table;
    if gm.id is not null then p_name := gm.name; end if;
  end if;
  -- Food Cart plan: guests pay first. The order waits as 'pending' until the cart confirms the payment.
  if coalesce(current_setting('envedine.plan', true), '') = 'cart' and not staff then
    if not s.cart_open then return jsonb_build_object('error', 'Sorry, the cart is closed right now.'); end if;
    if (select count(*) from {{S}}.qm_orders where status = 'pending' and table_no ~ '^TA-' and created_at > now() - interval '2 hours') >= greatest(1, least(50, coalesce(s.unpaid_max, 10))) then
      return jsonb_build_object('error', 'Too many unpaid orders right now. Please order and pay at the cart.');
    end if;
    st := 'pending';
  elsif s.confirm_orders and not staff then
    st := 'pending';
    -- 3 waiting orders per table, or per person in a group (at most 12 for the table).
    if (select count(*) from {{S}}.qm_orders where table_no = p_table and status = 'pending' and group_id is not distinct from gm.group_id and group_no is not distinct from gm.no) >= 3
       or (select count(*) from {{S}}.qm_orders where table_no = p_table and status = 'pending') >= 12 then
      return jsonb_build_object('error', 'Your earlier order is still waiting for staff to confirm it. Please wait a moment.');
    end if;
  end if;
  if (select count(*) from {{S}}.qm_orders where table_no = p_table and created_at > now() - interval '10 minutes') >= (case when gm.id is null then 8 else 24 end) then
    return jsonb_build_object('error', 'Too many orders from this table. Please ask a waiter.');
  end if;
  for e in select * from jsonb_array_elements(p_items) loop
    select * into it from {{S}}.qm_items where id = (e->>'id')::uuid;
    if not found or not it.available then
      return jsonb_build_object('error', coalesce(it.name, 'A dish') || ' has just sold out. Please remove it from your cart.');
    end if;
    q := greatest(1, least(50, coalesce((e->>'qty')::int, 1)));
    ln := left(btrim(coalesce(e->>'note', '')), 80); -- the guest's note for this dish, e.g. "no onion"
    if coalesce((e->>'half')::boolean, false) then
      if it.half_price is null then
        return jsonb_build_object('error', it.name || ' is not available as a half plate any more. Please update your cart.');
      end if;
      lines := lines || (jsonb_build_object('id', it.id, 'name', it.name || ' (Half)', 'price', it.half_price, 'qty', q, 'veg', it.veg, 'prep', it.prep, 'half', true) || case when ln <> '' then jsonb_build_object('note', ln) else '{}'::jsonb end);
      sub := sub + it.half_price * q;
    else
      lines := lines || (jsonb_build_object('id', it.id, 'name', it.name, 'price', it.price, 'qty', q, 'veg', it.veg, 'prep', it.prep) || case when ln <> '' then jsonb_build_object('note', ln) else '{}'::jsonb end);
      sub := sub + it.price * q;
    end if;
  end loop;
  perform pg_advisory_xact_lock(hashtext('{{S}}.qm_order_number'));
  select coalesce(max(number), 0) + 1 into num from {{S}}.qm_orders
   where created_at >= (date_trunc('day', now() at time zone s.tz)) at time zone s.tz;
  -- Data minimisation (DPDP): guest names and order notes are removed after 90 days.
  update {{S}}.qm_orders set name = '', note = '', items = (select coalesce(jsonb_agg(x - 'note' order by n), '[]'::jsonb) from jsonb_array_elements(items) with ordinality as t(x, n))
   where created_at < now() - interval '90 days' and (name <> '' or note <> '' or jsonb_path_exists(items, '$[*].note'));
  insert into {{S}}.qm_orders (id, number, table_no, name, note, items, subtotal, status, group_id, group_no)
  values (coalesce(case when staff then p_op end, gen_random_uuid()), num, p_table, left(coalesce(p_name, ''), 40), left(coalesce(p_note, ''), 300), lines, sub, st, gm.group_id, gm.no)
  returning * into o;
  return to_jsonb(o);
exception when invalid_text_representation or invalid_parameter_value then
  return jsonb_build_object('error', 'Your cart has a dish that no longer exists. Please refresh the menu.');
end $$;

-- ---- group order
-- What one member sees: the people, everyone's orders (without the order ids, which are the guests' own keys) and the bills.
create or replace function {{S}}.qm_group_json(p_me uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare m {{S}}.qm_group_members; g {{S}}.qm_groups;
begin
  select * into m from {{S}}.qm_group_members where id = p_me and left_at is null;
  if not found then return null; end if;
  select * into g from {{S}}.qm_groups where id = m.group_id;
  if g.created_at < now() - interval '8 hours' then return null; end if;
  return jsonb_build_object('table', g.table_no, 'code', g.code, 'ended', g.closed_at is not null, 'me', m.no,
    'members', (select jsonb_agg(jsonb_build_object('no', x.no, 'name', x.name, 'left', x.left_at is not null) order by x.no) from {{S}}.qm_group_members x where x.group_id = g.id),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('number', o.number, 'who', o.group_no, 'items', o.items, 'subtotal', o.subtotal, 'status', o.status, 'eta', o.eta, 'created_at', o.created_at, 'billed', o.bill_id is not null) order by o.created_at)
                        from {{S}}.qm_orders o where o.group_id = g.id), '[]'::jsonb),
    'bills', coalesce((select jsonb_agg(to_jsonb(b) - 'phone' - 'order_ids' - 'points' order by b.created_at) from {{S}}.qm_bills b
                        where b.status <> 'cancelled' and b.id in (select o.bill_id from {{S}}.qm_orders o where o.group_id = g.id)), '[]'::jsonb));
end $$;

-- Why a group cannot run at this table, or null when it can.
create or replace function {{S}}.qm_group_stop(p_table text)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(current_setting('envedine.plan', true), '') = 'cart' or upper(p_table) ~ '^TA(-|$)' then return 'Group orders are for tables only.'; end if;
  if p_table = '' or char_length(p_table) > 12 then return 'Please enter your table number.'; end if;
  if (select table_service from {{S}}.qm_settings where id = 1) and not exists (select 1 from {{S}}.qm_open_tables where table_no = p_table) then
    return 'Table ' || p_table || ' is not open for orders yet. Please ask a staff member to start your table.';
  end if;
  return null;
end $$;

create or replace function {{S}}.qm_group_start(p_table text, p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t text := btrim(coalesce(p_table, '')); nm text := btrim(left(coalesce(p_name, ''), 40)); err text := {{S}}.qm_group_stop(t); g uuid; me uuid; c text; r bytea;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if nm = '' then return jsonb_build_object('error', 'Please enter your name.'); end if;
  if (select count(*) from {{S}}.qm_groups where table_no = t and closed_at is null and created_at > now() - interval '8 hours') >= 20 then
    return jsonb_build_object('error', 'Too many groups at this table. Please ask a waiter.'); end if;
  -- Data minimisation (DPDP): names in old groups are forgotten.
  delete from {{S}}.qm_groups where created_at < now() - interval '2 days';
  loop
    r := {{X}}.gen_random_bytes(3);
    c := lpad(((get_byte(r, 0) * 65536 + get_byte(r, 1) * 256 + get_byte(r, 2)) % 1000000)::text, 6, '0');
    exit when not exists (select 1 from {{S}}.qm_groups where table_no = t and code = c);
  end loop;
  insert into {{S}}.qm_groups (table_no, code) values (t, c) returning id into g;
  insert into {{S}}.qm_group_members (group_id, no, name) values (g, 1, nm) returning id into me;
  return jsonb_build_object('key', me, 'group', {{S}}.qm_group_json(me));
end $$;

create or replace function {{S}}.qm_group_join(p_table text, p_code text, p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t text := btrim(coalesce(p_table, '')); nm text := btrim(left(coalesce(p_name, ''), 40)); err text := {{S}}.qm_group_stop(t); g uuid; me uuid; n int;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if nm = '' then return jsonb_build_object('error', 'Please enter your name.'); end if;
  select id into g from {{S}}.qm_groups where table_no = t and code = regexp_replace(coalesce(p_code, ''), '[^0-9]', '', 'g') and closed_at is null and created_at > now() - interval '8 hours' for update;
  if not found then return jsonb_build_object('error', 'This code does not match a group at your table. Please check it with your friend.'); end if;
  select coalesce(max(no), 0) + 1 into n from {{S}}.qm_group_members where group_id = g;
  if n > 30 then return jsonb_build_object('error', 'This group is full.'); end if;
  insert into {{S}}.qm_group_members (group_id, no, name) values (g, n, nm) returning id into me;
  return jsonb_build_object('key', me, 'group', {{S}}.qm_group_json(me));
end $$;

-- Leaving keeps the orders already placed. When the last person leaves, the group ends.
create or replace function {{S}}.qm_group_leave(p_me uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g uuid;
begin
  update {{S}}.qm_group_members set left_at = now() where id = p_me and left_at is null returning group_id into g;
  if g is not null and not exists (select 1 from {{S}}.qm_group_members where group_id = g and left_at is null) then
    update {{S}}.qm_groups set closed_at = now() where id = g and closed_at is null;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- A guest's phone remembers the ids of its own orders (and its group key) and asks only for those.
create or replace function {{S}}.qm_guest(p_ids jsonb, p_me uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare ids uuid[] := '{}'; x text;
begin
  if jsonb_typeof(p_ids) = 'array' then
    for x in select * from jsonb_array_elements_text(p_ids) limit 30 loop
      begin ids := ids || x::uuid; exception when invalid_text_representation then null; end;
    end loop;
  end if;
  return {{S}}.qm_versions() || jsonb_build_object(
    'orders', coalesce((select jsonb_agg(to_jsonb(o)) from {{S}}.qm_orders o where o.id = any(ids)), '[]'::jsonb),
    'bills', coalesce((select jsonb_agg(to_jsonb(b) - 'phone' || jsonb_build_object('loyal', b.phone <> '')) from {{S}}.qm_bills b
                        where b.id in (select bill_id from {{S}}.qm_orders where id = any(ids))), '[]'::jsonb),
    'fb', coalesce((select jsonb_agg(order_id) from {{S}}.qm_feedback where order_id = any(ids)), '[]'::jsonb),
    'group', case when p_me is not null then {{S}}.qm_group_json(p_me) end);
end $$;

-- Food Cart plan: the kitchen (or owner) confirms the guest paid by UPI or cash. The order then
-- goes to the cooking list and a paid bill is saved so sales reports stay correct.
create or replace function {{S}}.qm_cart_paid(p_pin text, p_id uuid, p_method text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('kitchen', p_pin); o {{S}}.qm_orders; s {{S}}.qm_settings; b {{S}}.qm_bills;
  sub numeric; half numeric; exact numeric; total numeric; n int;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if coalesce(current_setting('envedine.plan', true), '') <> 'cart' then return jsonb_build_object('error', 'This is only for the Food Cart plan.'); end if;
  if p_method not in ('UPI', 'Cash') then return jsonb_build_object('error', 'Only UPI or cash.'); end if;
  select * into o from {{S}}.qm_orders where id = p_id for update;
  if not found then return jsonb_build_object('error', 'Order not found.'); end if;
  if o.status = 'rejected' then return jsonb_build_object('error', 'This order was cancelled.'); end if;
  if o.bill_id is not null then return jsonb_build_object('error', 'This order is already paid.'); end if;
  select * into s from {{S}}.qm_settings where id = 1 for update;
  sub := round(o.subtotal, 2);
  half := round(sub * s.gst_rate / 200, 2);
  exact := sub + half * 2;
  total := round(exact);
  n := s.bill_counter + 1;
  update {{S}}.qm_settings set bill_counter = n where id = 1;
  insert into {{S}}.qm_bills (number, table_no, order_ids, lines, subtotal, discount, taxable, gst_rate, cgst, sgst, round_off, total, customer, phone, reward, status, method, paid_at)
  values (n, o.table_no, jsonb_build_array(o.id),
          (select coalesce(jsonb_agg(jsonb_build_object('name', l->>'name', 'price', (l->>'price')::numeric, 'qty', (l->>'qty')::int,
                    'amount', round((l->>'price')::numeric * (l->>'qty')::int, 2))), '[]'::jsonb) from jsonb_array_elements(o.items) l),
          sub, 0, sub, s.gst_rate, half, half, total - exact, total, coalesce(o.name, ''), '', '', 'paid', p_method, now())
  returning * into b;
  update {{S}}.qm_orders set bill_id = b.id, status = case when status = 'pending' then 'placed' else status end where id = p_id returning * into o;
  return jsonb_build_object('order', to_jsonb(o), 'bill', to_jsonb(b));
end $$;

-- The guest can cancel their own order until the kitchen starts cooking it. The order id is
-- only known to the phone that placed it, so it works as the guest's key.
create or replace function {{S}}.qm_cancel_order(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o {{S}}.qm_orders; b {{S}}.qm_bills;
begin
  select * into o from {{S}}.qm_orders where id = p_id for update;
  if not found then return jsonb_build_object('error', 'Order not found.'); end if;
  if o.status = 'rejected' then return to_jsonb(o); end if;
  if o.bill_id is null then
    if o.status not in ('pending', 'placed') then
      return jsonb_build_object('error', 'The kitchen has already started cooking. Please ask the staff to cancel it.');
    end if;
    update {{S}}.qm_orders set status = 'rejected', cancelled_at = now() where id = p_id returning * into o;
    return to_jsonb(o);
  end if;
  -- Paid already (Food Cart): allowed for 2 minutes after paying; the cart gives the money back in cash.
  select * into b from {{S}}.qm_bills where id = o.bill_id for update;
  if b.status <> 'paid' or b.paid_at < now() - interval '2 minutes' or o.status in ('ready', 'served') then
    return jsonb_build_object('error', 'Orders can be cancelled only within 2 minutes of paying. Please ask at the cart.');
  end if;
  update {{S}}.qm_bills set status = 'cancelled' where id = b.id;
  update {{S}}.qm_orders set status = 'rejected', cancelled_at = now(), refund_due = b.total where id = p_id returning * into o;
  return to_jsonb(o);
end $$;

-- Food Cart: open or close the cart. Guests can order only while it is open.
create or replace function {{S}}.qm_set_open(p_pin text, p_open boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('kitchen', p_pin);
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  update {{S}}.qm_settings set cart_open = coalesce(p_open, false),
    cart_open_at = case when coalesce(p_open, false) and not cart_open then now() else cart_open_at end,
    settings_version = settings_version + 1 where id = 1;
  return {{S}}.qm_settings_json();
end $$;

-- Food Cart: the kitchen (or owner) gave the cancelled order's money back in cash.
create or replace function {{S}}.qm_refund_done(p_pin text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('kitchen', p_pin); o {{S}}.qm_orders;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  update {{S}}.qm_orders set refunded_at = now() where id = p_id and refund_due > 0 and refunded_at is null returning * into o;
  if not found then return jsonb_build_object('error', 'This refund is already done.'); end if;
  return to_jsonb(o);
end $$;

create or replace function {{S}}.qm_call(p_table text, p_type text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  p_table := btrim(coalesce(p_table, ''));
  if p_table = '' or char_length(p_table) > 12 or p_type not in ('waiter','water','bill','cutlery') then
    return jsonb_build_object('error', 'Please enter your table number.');
  end if;
  if (select count(*) from {{S}}.qm_calls where not done) >= 100 then return jsonb_build_object('error', 'Please ask a waiter.'); end if;
  if not exists (select 1 from {{S}}.qm_calls where table_no = p_table and type = p_type and not done) then
    insert into {{S}}.qm_calls (table_no, type) values (p_table, p_type);
  end if;
  delete from {{S}}.qm_calls where done and created_at < now() - interval '2 days';
  return jsonb_build_object('ok', true);
end $$;

create or replace function {{S}}.qm_add_feedback(p_order uuid, p_food int, p_service int, p_comment text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  select table_no into t from {{S}}.qm_orders where id = p_order;
  if not found then return jsonb_build_object('error', 'Order not found.'); end if;
  if coalesce(p_food, 0) not between 1 and 5 then return jsonb_build_object('error', 'Please choose a rating.'); end if;
  insert into {{S}}.qm_feedback (order_id, table_no, food, service, comment)
  values (p_order, t, p_food, case when coalesce(p_service, 0) between 1 and 5 then p_service else p_food end, left(btrim(coalesce(p_comment, '')), 500))
  on conflict (order_id) do nothing;
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- kitchen functions (kitchen or admin PIN)
-- p_role: 'admin' (the admin page: owner, manager or cashier) or 'kitchen' (kitchen and waiter pages: any login).
create or replace function {{S}}.qm_check(p_role text, p_pin text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare w text := {{S}}.qm_pin_who(p_pin);
begin
  if w = '!setup' then return jsonb_build_object('error', 'The restaurant is not set up yet.'); end if;
  if w = '!locked' then return jsonb_build_object('error', 'Too many wrong PINs. Please wait 15 minutes.'); end if;
  if w = '!wrong' then return jsonb_build_object('error', 'Wrong PIN.'); end if;
  if w = '!plan' then return jsonb_build_object('error', 'Your login is paused: the restaurant''s plan has fewer team places. Please ask the owner.'); end if;
  if p_role = 'admin' and not {{S}}.qm_can(w, 'billing') then
    return jsonb_build_object('error', 'Your login cannot open the admin page. Use the kitchen or waiter page.');
  end if;
  if w = 'owner' and p_role in ('kitchen', 'waiter') then
    return jsonb_build_object('error', 'This is the admin PIN. Use the ' || p_role || ' PIN (the owner sets it in Admin, Settings).');
  end if;
  if w like 'm:%' and p_role in ('kitchen', 'waiter') and position(p_role in w) = 0 then
    return jsonb_build_object('error', 'Your login cannot open the ' || p_role || ' page. Please ask the owner.');
  end if;
  return jsonb_build_object('ok', true, 'role', {{S}}.qm_role(w), 'name', coalesce(nullif(current_setting('envedine.member', true), ''), 'Owner'));
end $$;

create or replace function {{S}}.qm_kitchen(p_pin text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('kitchen', p_pin);
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  return {{S}}.qm_versions() || jsonb_build_object(
    'orders', coalesce((select jsonb_agg(to_jsonb(o) order by o.created_at) from {{S}}.qm_orders o where o.created_at > now() - interval '18 hours'), '[]'::jsonb),
    'calls', coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at) from {{S}}.qm_calls c where not c.done), '[]'::jsonb));
end $$;

-- Takes the ingredients of an order from stock once, using each dish's recipe (amount per plate).
create or replace function {{S}}.qm_take_stock(p_order uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare o {{S}}.qm_orders; l jsonb; r jsonb; rec jsonb; amt numeric; st {{S}}.qm_stock;
begin
  select * into o from {{S}}.qm_orders where id = p_order for update;
  if not found or o.stock_done then return; end if;
  for l in select * from jsonb_array_elements(o.items) loop
    select recipe into rec from {{S}}.qm_items where id::text = l->>'id';
    if rec is null or jsonb_typeof(rec) <> 'array' then continue; end if;
    for r in select * from jsonb_array_elements(rec) loop
      begin
        amt := round((r->>'q')::numeric * (l->>'qty')::int * case when coalesce((l->>'half')::boolean, false) then 0.5 else 1 end, 3);
        update {{S}}.qm_stock set qty = qty - amt, updated_at = now() where id = (r->>'s')::uuid returning * into st;
        if found and amt <> 0 then
          insert into {{S}}.qm_stock_log (stock_id, change, qty_after, kind, note)
          values (st.id, -amt, st.qty, 'sale', left('Order #' || o.number || ' · ' || (l->>'qty') || ' × ' || (l->>'name'), 120));
        end if;
      exception when invalid_text_representation or numeric_value_out_of_range then null;
      end;
    end loop;
  end loop;
  update {{S}}.qm_orders set stock_done = true where id = p_order;
end $$;

create or replace function {{S}}.qm_update_order(p_pin text, p_id uuid, p_action text, p_minutes int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('kitchen', p_pin); o {{S}}.qm_orders; m int := greatest(1, least(180, coalesce(p_minutes, 5)));
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  select * into o from {{S}}.qm_orders where id = p_id for update;
  if not found then return jsonb_build_object('error', 'Order not found.'); end if;
  if p_action = 'confirm' then
    if o.status <> 'pending' then return jsonb_build_object('error', 'This order was already confirmed.'); end if;
    -- On a Food Cart only a recorded payment sends the order to the kitchen.
    if coalesce(current_setting('envedine.plan', true), '') = 'cart' then return jsonb_build_object('error', 'Mark the payment as UPI or cash first.'); end if;
    update {{S}}.qm_orders set status = 'placed' where id = p_id returning * into o;
  elsif p_action = 'accept' then
    if o.status = 'pending' then return jsonb_build_object('error', 'Staff must confirm this order first.'); end if;
    if o.status <> 'placed' then return jsonb_build_object('error', 'This order was already accepted.'); end if;
    update {{S}}.qm_orders set status = 'preparing', accepted_at = now(), prep_minutes = m, eta = now() + make_interval(mins => m) where id = p_id returning * into o;
  elsif p_action = 'extend' then
    if o.status <> 'preparing' then return jsonb_build_object('error', 'Only orders being cooked can get more time.'); end if;
    update {{S}}.qm_orders set eta = greatest(coalesce(eta, now()), now()) + make_interval(mins => m), prep_minutes = coalesce(prep_minutes, 0) + m where id = p_id returning * into o;
  elsif p_action = 'ready' then
    if o.status not in ('placed', 'preparing', 'ready') then return jsonb_build_object('error', 'This order is not being cooked.'); end if;
    update {{S}}.qm_orders set status = 'ready', ready_at = now(), accepted_at = coalesce(accepted_at, now()) where id = p_id returning * into o;
  elsif p_action = 'served' then
    if o.status in ('pending', 'rejected') then return jsonb_build_object('error', 'This order is not being cooked.'); end if;
    update {{S}}.qm_orders set status = 'served', served_at = now(), ready_at = coalesce(ready_at, now()) where id = p_id returning * into o;
  elsif p_action = 'reject' then
    if o.status not in ('pending', 'placed') then return jsonb_build_object('error', 'Only new orders can be rejected.'); end if;
    update {{S}}.qm_orders set status = 'rejected' where id = p_id returning * into o;
  elsif p_action = 'undo' then
    if o.status = 'served' then
      update {{S}}.qm_orders set status = 'ready', served_at = null where id = p_id returning * into o;
    elsif o.status = 'ready' then
      update {{S}}.qm_orders set status = 'preparing', ready_at = null,
        eta = case when eta is null or eta < now() then now() + interval '5 minutes' else eta end where id = p_id returning * into o;
    end if;
  else
    return jsonb_build_object('error', 'Unknown action.');
  end if;
  if not o.stock_done and o.status in ('preparing', 'ready', 'served') then
    perform {{S}}.qm_take_stock(o.id);
    select * into o from {{S}}.qm_orders where id = o.id;
  end if;
  return to_jsonb(o);
end $$;

create or replace function {{S}}.qm_done_call(p_pin text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('kitchen', p_pin);
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  update {{S}}.qm_calls set done = true where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- admin functions (admin PIN)
create or replace function {{S}}.qm_admin(p_pin text, p_since timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare w text := {{S}}.qm_pin_who(p_pin); since timestamptz := greatest(coalesce(p_since, now()), now() - interval '40 days');
  tz text := coalesce((select tz from {{S}}.qm_settings where id = 1), 'Asia/Kolkata'); d0 date; mg boolean;
begin
  if w like '!%' or not {{S}}.qm_can(w, 'billing') then
    return jsonb_build_object('error', case w when '!locked' then 'Too many wrong PINs. Please wait 15 minutes.' when '!setup' then 'The restaurant is not set up yet.' else 'Wrong PIN.' end);
  end if;
  mg := {{S}}.qm_can(w, 'manage');
  d0 := (since at time zone tz)::date - 1;
  return {{S}}.qm_versions() || jsonb_build_object('role', {{S}}.qm_role(w),
    'team', case when w <> 'owner' then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'panels', t.panels, 'active', t.active, 'created_at', t.created_at, 'account', t.account_id is not null) order by t.created_at) from {{S}}.qm_members t), '[]'::jsonb) end,
    'orders', coalesce((select jsonb_agg(to_jsonb(o) order by o.created_at) from {{S}}.qm_orders o where o.created_at >= since), '[]'::jsonb),
    'bills', coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at) from {{S}}.qm_bills b
                        where b.created_at >= since or b.paid_at >= since or b.status = 'unpaid'), '[]'::jsonb),
    'calls', coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at) from {{S}}.qm_calls c where not c.done), '[]'::jsonb),
    'open_tables', coalesce((select jsonb_agg(jsonb_build_object('table', t.table_no, 'opened_at', t.opened_at, 'opened_by', t.opened_by)) from {{S}}.qm_open_tables t), '[]'::jsonb))
  || case when not mg then '{}'::jsonb else jsonb_build_object(
    'feedback', coalesce((select jsonb_agg(to_jsonb(f) order by f.created_at desc) from
                          (select * from {{S}}.qm_feedback where created_at >= since order by created_at desc limit 1000) f), '[]'::jsonb),
    'expenses', coalesce((select jsonb_agg(to_jsonb(e) order by e.day, e.created_at) from {{S}}.qm_expenses e where e.day >= d0 or e.created_at >= since), '[]'::jsonb),
    'staff', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from {{S}}.qm_staff x), '[]'::jsonb),
    'attendance', coalesce((select jsonb_agg(to_jsonb(a)) from {{S}}.qm_attendance a where a.day >= d0 or a.at >= since), '[]'::jsonb),
    'stock', coalesce((select jsonb_agg(to_jsonb(k) order by k.name) from {{S}}.qm_stock k), '[]'::jsonb),
    'stock_log', coalesce((select jsonb_agg(to_jsonb(g) order by g.at desc) from (select * from {{S}}.qm_stock_log order by at desc limit 80) g), '[]'::jsonb),
    'customers', coalesce((select jsonb_agg(to_jsonb(c) order by c.last_visit desc nulls last) from (select * from {{S}}.qm_customers order by last_visit desc nulls last limit 500) c), '[]'::jsonb),
    'recipes', coalesce((select jsonb_object_agg(i.id, i.recipe) from {{S}}.qm_items i where i.recipe <> '[]'::jsonb), '{}'::jsonb)) end;
end $$;

-- True when two logins would end up with the same PIN (new PINs in d, the others unchanged).
create or replace function {{S}}.qm_pins_clash(d jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare s {{S}}.qm_settings; k text[] := array['adminPin','managerPin','cashierPin','kitchenPin','waiterPin']; h text[]; i int; j int; a text; b text;
begin
  select * into s from {{S}}.qm_settings where id = 1;
  h := array[s.admin_pin_hash, s.manager_pin_hash, s.cashier_pin_hash, s.kitchen_pin_hash, s.waiter_pin_hash];
  for i in 1..5 loop
    a := nullif(nullif(coalesce(d->>k[i], ''), ''), 'off');
    if a is not null and exists (select 1 from {{S}}.qm_members t where t.pin_key = {{S}}.qm_pin_key(a)) then return true; end if;
    for j in 1..5 loop
      continue when i = j;
      b := coalesce(d->>k[j], '');
      if b = 'off' then continue; end if;
      if a is not null and b <> '' and a = b then return true; end if;
      if a is not null and b = '' and h[j] <> '' and h[j] = {{X}}.crypt(a, h[j]) then return true; end if;
    end loop;
  end loop;
  return false;
end $$;

create or replace function {{S}}.qm_save_settings(p_pin text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('admin', p_pin); d jsonb := coalesce(p_data, '{}'::jsonb);
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if d ? 'halls' then
    if jsonb_typeof(d->'halls') <> 'array' or jsonb_array_length(d->'halls') > 20 then return jsonb_build_object('error', 'Up to 20 halls.'); end if;
    if jsonb_array_length(d->'halls') > 0 and current_setting('envedine.plan', true) is distinct from 'pro' then
      return jsonb_build_object('error', 'Halls are part of the Pro plan.'); end if;
    if exists (select 1 from jsonb_array_elements(d->'halls') x
               where char_length(btrim(coalesce(x->>'name', ''))) not between 1 and 30 or coalesce(x->>'code', '') !~ '^[A-Z]{1,5}$' or x->>'code' = 'TA'
                  or coalesce(x->>'tables', '') !~ '^\d{1,3}$' or (x->>'tables')::int not between 1 and 100) then
      return jsonb_build_object('error', 'Every hall needs a name and 1 to 100 tables.'); end if;
    if (select count(distinct x->>'code') from jsonb_array_elements(d->'halls') x) <> jsonb_array_length(d->'halls') then
      return jsonb_build_object('error', 'Two halls have the same short code.'); end if;
    d := jsonb_set(d, '{halls}', coalesce((select jsonb_agg(jsonb_build_object('name', btrim(x->>'name'), 'code', x->>'code', 'tables', (x->>'tables')::int))
                                           from jsonb_array_elements(d->'halls') x), '[]'::jsonb));
  end if;
  if coalesce(d->>'waiterPin', '') not in ('', 'off') and d->>'waiterPin' !~ '^\d{4,8}$' then return jsonb_build_object('error', 'PINs must be 4 to 8 digits.'); end if;
  if coalesce(d->>'kitchenPin', '') not in ('', 'off') and d->>'kitchenPin' !~ '^\d{4,8}$' then return jsonb_build_object('error', 'PINs must be 4 to 8 digits.'); end if;
  if d ? 'adminPin' and coalesce(d->>'adminPin', '') <> '' and d->>'adminPin' !~ '^\d{4,8}$' then return jsonb_build_object('error', 'PINs must be 4 to 8 digits.'); end if;
  if coalesce(d->>'managerPin', '') not in ('', 'off') and d->>'managerPin' !~ '^\d{4,8}$' then return jsonb_build_object('error', 'PINs must be 4 to 8 digits.'); end if;
  if coalesce(d->>'cashierPin', '') not in ('', 'off') and d->>'cashierPin' !~ '^\d{4,8}$' then return jsonb_build_object('error', 'PINs must be 4 to 8 digits.'); end if;
  if {{S}}.qm_pins_clash(d) then return jsonb_build_object('error', 'Every screen and team member needs a different PIN.'); end if;
  if coalesce(d->>'adminPin', '') <> '' and exists (select 1 from {{S}}.qm_members where pin_key = {{S}}.qm_pin_key(d->>'adminPin')) then
    return jsonb_build_object('error', 'A team member already uses this PIN. Choose another.');
  end if;
  update {{S}}.qm_settings set
    name = coalesce(nullif(btrim(left(d->>'name', 80)), ''), name),
    tagline = coalesce(left(d->>'tagline', 80), tagline),
    logo = case when d ? 'logo' then {{S}}.qm_img(d->>'logo') else logo end,
    color = case when d->>'color' ~ '^#[0-9a-fA-F]{6}$' then d->>'color' else color end,
    currency = coalesce(nullif(left(regexp_replace(d->>'currency', '[<>&"'']', '', 'g'), 4), ''), currency),
    address = coalesce(left(d->>'address', 160), address),
    phone = coalesce(left(d->>'phone', 30), phone),
    gstin = coalesce(upper(left(d->>'gstin', 15)), gstin),
    fssai = coalesce(left(d->>'fssai', 20), fssai),
    gst_rate = case when nullif(d->>'gstRate', '') is null then gst_rate else greatest(0, least(28, (d->>'gstRate')::numeric)) end,
    upi_id = coalesce(left(btrim(d->>'upiId'), 60), upi_id),
    upi_name = coalesce(left(d->>'upiName', 60), upi_name),
    bill_footer = coalesce(left(d->>'billFooter', 120), bill_footer),
    loyalty_on = case when d ? 'loyaltyOn' then coalesce((d->>'loyaltyOn')::boolean, loyalty_on) else loyalty_on end,
    loyalty_goal = case when nullif(d->>'loyaltyGoal', '') is null then loyalty_goal else greatest(2, least(20, (d->>'loyaltyGoal')::int)) end,
    loyalty_pct = case when nullif(d->>'loyaltyPct', '') is null then loyalty_pct else greatest(0, least(100, (d->>'loyaltyPct')::numeric)) end,
    loyalty_text = coalesce(left(btrim(d->>'loyaltyText'), 60), loyalty_text),
    table_service = case when d ? 'tableService' then coalesce((d->>'tableService')::boolean, table_service) else table_service end,
    unpaid_max = case when nullif(d->>'unpaidMax', '') is null then unpaid_max else greatest(1, least(50, (d->>'unpaidMax')::int)) end,
    panel_color = case when not d ? 'panelColor' then panel_color when d->>'panelColor' ~ '^#[0-9a-fA-F]{6}$' then d->>'panelColor' else '' end,
    confirm_orders = case when d ? 'confirmOrders' then coalesce((d->>'confirmOrders')::boolean, confirm_orders) else confirm_orders end,
    tables = case when nullif(d->>'tables', '') is null then tables else greatest(1, least(200, (d->>'tables')::int)) end,
    halls = case when d ? 'halls' then d->'halls' else halls end,
    kitchen_pin_hash = case coalesce(d->>'kitchenPin', '') when '' then kitchen_pin_hash when 'off' then '' else {{X}}.crypt(d->>'kitchenPin', {{X}}.gen_salt('bf')) end,
    waiter_pin_hash = case coalesce(d->>'waiterPin', '') when '' then waiter_pin_hash when 'off' then '' else {{X}}.crypt(d->>'waiterPin', {{X}}.gen_salt('bf')) end,
    admin_pin_hash = case when coalesce(d->>'adminPin', '') <> '' then {{X}}.crypt(d->>'adminPin', {{X}}.gen_salt('bf')) else admin_pin_hash end,
    owner_pin_set = owner_pin_set or coalesce(d->>'adminPin', '') <> '',
    manager_pin_hash = case coalesce(d->>'managerPin', '') when '' then manager_pin_hash when 'off' then '' else {{X}}.crypt(d->>'managerPin', {{X}}.gen_salt('bf')) end,
    cashier_pin_hash = case coalesce(d->>'cashierPin', '') when '' then cashier_pin_hash when 'off' then '' else {{X}}.crypt(d->>'cashierPin', {{X}}.gen_salt('bf')) end,
    settings_version = settings_version + 1
  where id = 1;
  return {{S}}.qm_settings_json();
exception when invalid_text_representation then
  return jsonb_build_object('error', 'Please check the numbers you entered.');
end $$;

-- Keeps only valid recipe rows: [{"s": stock id, "q": amount per plate}], at most 20.
create or replace function {{S}}.qm_clean_recipe(r jsonb)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare out jsonb := '[]'::jsonb; e jsonb; q numeric;
begin
  if r is null or jsonb_typeof(r) <> 'array' then return out; end if;
  for e in select * from jsonb_array_elements(r) limit 20 loop
    begin
      q := round((e->>'q')::numeric, 3);
      if q > 0 and q < 100000 and exists (select 1 from {{S}}.qm_stock where id = (e->>'s')::uuid) then
        out := out || jsonb_build_object('s', e->>'s', 'q', q);
      end if;
    exception when others then null;
    end;
  end loop;
  return out;
end $$;

create or replace function {{S}}.qm_save_item(p_pin text, p_item jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('admin', p_pin); it {{S}}.qm_items; d jsonb := coalesce(p_item, '{}'::jsonb);
  nm text := btrim(left(coalesce(d->>'name', ''), 80)); pr numeric; hp numeric;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if nm = '' then return jsonb_build_object('error', 'Please give the dish a name.'); end if;
  pr := nullif(d->>'price', '')::numeric;
  if pr is null or pr < 0 then return jsonb_build_object('error', 'Please enter a price.'); end if;
  hp := nullif(btrim(coalesce(d->>'half_price', '')), '')::numeric;
  if hp is not null and (hp < 0 or hp >= pr) then return jsonb_build_object('error', 'The half plate price must be less than the full plate price.'); end if;
  if char_length(coalesce(d->>'photo', '')) > 400000 then return jsonb_build_object('error', 'That photo is too large. Please choose a smaller one.'); end if;
  if nullif(d->>'id', '') is not null and exists (select 1 from {{S}}.qm_items where id = (d->>'id')::uuid) then
    update {{S}}.qm_items set name = nm, description = left(btrim(coalesce(d->>'description', '')), 300),
      category = coalesce(nullif(btrim(left(d->>'category', 40)), ''), 'Menu'), price = round(pr, 2),
      veg = coalesce((d->>'veg')::boolean, true), bestseller = coalesce((d->>'bestseller')::boolean, false),
      available = coalesce((d->>'available')::boolean, true), prep = greatest(1, least(120, coalesce(nullif(d->>'prep', '')::int, 10))),
      emoji = left(coalesce(d->>'emoji', ''), 8), photo = {{S}}.qm_img(d->>'photo'),
      recipe = case when d ? 'recipe' then {{S}}.qm_clean_recipe(d->'recipe') else recipe end,
      half_price = case when d ? 'half_price' then round(hp, 2) else half_price end,
      full_qty = case when d ? 'full_qty' then btrim(left(coalesce(d->>'full_qty', ''), 30)) else full_qty end,
      half_qty = case when d ? 'half_qty' then btrim(left(coalesce(d->>'half_qty', ''), 30)) else half_qty end
    where id = (d->>'id')::uuid returning * into it;
  else
    insert into {{S}}.qm_items (name, description, category, price, veg, bestseller, available, prep, emoji, photo, sort, recipe, half_price, full_qty, half_qty)
    values (nm, left(btrim(coalesce(d->>'description', '')), 300), coalesce(nullif(btrim(left(d->>'category', 40)), ''), 'Menu'), round(pr, 2),
            coalesce((d->>'veg')::boolean, true), coalesce((d->>'bestseller')::boolean, false), coalesce((d->>'available')::boolean, true),
            greatest(1, least(120, coalesce(nullif(d->>'prep', '')::int, 10))), left(coalesce(d->>'emoji', ''), 8), {{S}}.qm_img(d->>'photo'),
            coalesce((select max(sort) + 1 from {{S}}.qm_items), 0), {{S}}.qm_clean_recipe(d->'recipe'), round(hp, 2),
            btrim(left(coalesce(d->>'full_qty', ''), 30)), btrim(left(coalesce(d->>'half_qty', ''), 30)))
    returning * into it;
  end if;
  update {{S}}.qm_settings set menu_version = menu_version + 1 where id = 1;
  return to_jsonb(it);
exception when invalid_text_representation then
  return jsonb_build_object('error', 'Please check the price and cooking time.');
end $$;

create or replace function {{S}}.qm_set_available(p_pin text, p_id uuid, p_on boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
-- On a Food Cart the cook marks dishes sold out from the kitchen screen.
declare err text := {{S}}.qm_pin_error(case when coalesce(current_setting('envedine.plan', true), '') = 'cart' then 'kitchen' else 'manage' end, p_pin);
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  update {{S}}.qm_items set available = coalesce(p_on, true) where id = p_id;
  update {{S}}.qm_settings set menu_version = menu_version + 1 where id = 1;
  return jsonb_build_object('ok', true);
end $$;

-- Manager marks a dish as today's special (or takes it off).
create or replace function {{S}}.qm_set_special(p_pin text, p_id uuid, p_on boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('manage', p_pin); tz text := coalesce((select tz from {{S}}.qm_settings where id = 1), 'Asia/Kolkata');
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  update {{S}}.qm_items set special_day = case when p_on then (now() at time zone tz)::date end where id = p_id;
  if not found then return jsonb_build_object('error', 'Dish not found.'); end if;
  update {{S}}.qm_settings set menu_version = menu_version + 1 where id = 1;
  return jsonb_build_object('ok', true, 'special_day', (select special_day from {{S}}.qm_items where id = p_id));
end $$;

create or replace function {{S}}.qm_delete_item(p_pin text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('admin', p_pin);
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  delete from {{S}}.qm_items where id = p_id;
  update {{S}}.qm_settings set menu_version = menu_version + 1 where id = 1;
  return jsonb_build_object('ok', true);
end $$;

-- Swap a dish with its neighbour in the same category (p_dir: -1 up, 1 down).
create or replace function {{S}}.qm_move_item(p_pin text, p_id uuid, p_dir int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('admin', p_pin); a {{S}}.qm_items; b {{S}}.qm_items;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  -- make every sort value unique first
  with r as (select id, row_number() over (order by sort, id::text) as rn from {{S}}.qm_items)
  update {{S}}.qm_items i set sort = r.rn from r where i.id = r.id and i.sort is distinct from r.rn;
  select * into a from {{S}}.qm_items where id = p_id;
  if not found then return jsonb_build_object('ok', true); end if;
  if p_dir < 0 then
    select * into b from {{S}}.qm_items where category = a.category and (sort, id::text) < (a.sort, a.id::text) order by sort desc, id::text desc limit 1;
  else
    select * into b from {{S}}.qm_items where category = a.category and (sort, id::text) > (a.sort, a.id::text) order by sort, id::text limit 1;
  end if;
  if b.id is null then return jsonb_build_object('ok', true); end if;
  update {{S}}.qm_items set sort = b.sort where id = a.id;
  update {{S}}.qm_items set sort = a.sort where id = b.id;
  update {{S}}.qm_settings set menu_version = menu_version + 1 where id = 1;
  return jsonb_build_object('ok', true);
end $$;

-- Loyalty is on only when the owner turned it on and the restaurant is on the Pro plan.
create or replace function {{S}}.qm_loyal(s {{S}}.qm_settings)
returns boolean language sql stable set search_path = '' as $$
  select s.loyalty_on and coalesce(current_setting('envedine.plan', true), '') = 'pro';
$$;
create or replace function {{S}}.qm_reward_label(s {{S}}.qm_settings)
returns text language sql immutable set search_path = '' as $$
  select coalesce(nullif(btrim(s.loyalty_text), ''), trim(trailing '.' from trim(trailing '0' from s.loyalty_pct::text)) || '% off');
$$;
-- Mobile number as 10 digits ('' when empty), or null when it is not a valid Indian mobile number.
create or replace function {{S}}.qm_phone(p text)
returns text language sql immutable set search_path = '' as $$
  select case when d = '' then '' when d ~ '^[6-9][0-9]{9}$' then d end
  from (select right(regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g'), 10) d) x;
$$;

-- Cashier looks up a guest's points while making the bill.
create or replace function {{S}}.qm_customer(p_pin text, p_phone text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('billing', p_pin); s {{S}}.qm_settings; ph text := {{S}}.qm_phone(p_phone); c {{S}}.qm_customers;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  select * into s from {{S}}.qm_settings where id = 1;
  if not {{S}}.qm_loyal(s) then return jsonb_build_object('error', 'Loyalty points are not turned on.'); end if;
  if ph is null or ph = '' then return jsonb_build_object('error', 'Please enter a 10-digit mobile number.'); end if;
  select * into c from {{S}}.qm_customers where phone = ph;
  return jsonb_build_object('phone', ph, 'new', c.phone is null, 'points', coalesce(c.points, 0), 'visits', coalesce(c.visits, 0),
    'goal', s.loyalty_goal, 'unlocked', coalesce(c.points, 0) >= s.loyalty_goal, 'reward', {{S}}.qm_reward_label(s),
    'today', c.last_visit = (now() at time zone s.tz)::date);
end $$;

create or replace function {{S}}.qm_create_bill(p_pin text, p_table text, p_discount numeric, p_customer text, p_phone text default '', p_reward boolean default false, p_op uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('billing', p_pin); s {{S}}.qm_settings; o record; l jsonb; k text; ph text := {{S}}.qm_phone(p_phone); rw text := ''; cp int;
  agg jsonb := '{}'::jsonb; pos int := 0; ids jsonb := '[]'::jsonb; sub numeric := 0; disc numeric; taxable numeric; half numeric; exact numeric; total numeric;
  b {{S}}.qm_bills; n int;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  select * into s from {{S}}.qm_settings where id = 1 for update;
  for o in select * from {{S}}.qm_orders where table_no = p_table and bill_id is null and status not in ('rejected', 'pending') order by created_at for update loop
    ids := ids || to_jsonb(o.id);
    for l in select * from jsonb_array_elements(o.items) loop
      k := (l->>'name') || '|' || (l->>'price');
      if agg ? k then
        agg := jsonb_set(agg, array[k, 'qty'], to_jsonb((agg->k->>'qty')::int + (l->>'qty')::int));
      else
        pos := pos + 1;
        agg := agg || jsonb_build_object(k, jsonb_build_object('name', l->>'name', 'price', (l->>'price')::numeric, 'qty', (l->>'qty')::int, 'pos', pos));
      end if;
      sub := sub + (l->>'price')::numeric * (l->>'qty')::int;
    end loop;
  end loop;
  if jsonb_array_length(ids) = 0 then return jsonb_build_object('error', 'Table ' || coalesce(p_table, '') || ' has no orders to bill.'); end if;
  if not {{S}}.qm_loyal(s) then ph := ''; p_reward := false; end if;
  if ph is null then return jsonb_build_object('error', 'Please enter a 10-digit mobile number, or leave it empty.'); end if;
  sub := round(sub, 2);
  disc := least(sub, greatest(0, round(coalesce(p_discount, 0), 2)));
  if coalesce(p_reward, false) then
    select points into cp from {{S}}.qm_customers where phone = ph for update;
    if ph = '' or coalesce(cp, 0) < s.loyalty_goal then return jsonb_build_object('error', 'No reward is unlocked for this mobile number yet.'); end if;
    update {{S}}.qm_customers set points = points - s.loyalty_goal where phone = ph;
    disc := least(sub, disc + round(sub * s.loyalty_pct / 100, 2));
    rw := {{S}}.qm_reward_label(s);
  end if;
  taxable := sub - disc;
  half := round(taxable * s.gst_rate / 200, 2);
  exact := taxable + half * 2;
  total := round(exact);
  n := s.bill_counter + 1;
  update {{S}}.qm_settings set bill_counter = n where id = 1;
  insert into {{S}}.qm_bills (id, number, table_no, order_ids, lines, subtotal, discount, taxable, gst_rate, cgst, sgst, round_off, total, customer, phone, reward)
  values (coalesce(p_op, gen_random_uuid()), n, p_table, ids,
          (select coalesce(jsonb_agg(jsonb_build_object('name', v->>'name', 'price', (v->>'price')::numeric, 'qty', (v->>'qty')::int,
                    'amount', round((v->>'price')::numeric * (v->>'qty')::int, 2)) order by (v->>'pos')::int), '[]'::jsonb)
             from jsonb_each(agg) as e(key, v)),
          sub, disc, taxable, s.gst_rate, half, half, total - exact, total, left(btrim(coalesce(p_customer, '')), 60), ph, rw)
  returning * into b;
  update {{S}}.qm_orders set bill_id = b.id where id in (select (x #>> '{}')::uuid from jsonb_array_elements(ids) x);
  update {{S}}.qm_calls set done = true where table_no = p_table and type = 'bill';
  return to_jsonb(b);
end $$;

create or replace function {{S}}.qm_pay_bill(p_pin text, p_id uuid, p_method text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('billing', p_pin); b {{S}}.qm_bills; s {{S}}.qm_settings; d date; p int;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if p_method not in ('UPI', 'Cash', 'Card') then return jsonb_build_object('error', 'Unknown payment method.'); end if;
  update {{S}}.qm_bills set status = 'paid', method = p_method, paid_at = now() where id = p_id and status = 'unpaid' returning * into b;
  if not found then return jsonb_build_object('error', 'This bill is already paid or cancelled.'); end if;
  select * into s from {{S}}.qm_settings where id = 1;
  if b.phone <> '' and {{S}}.qm_loyal(s) then
    d := (now() at time zone s.tz)::date;
    insert into {{S}}.qm_customers as c (phone, points, visits, last_visit) values (b.phone, 1, 1, d)
    on conflict (phone) do update set points = c.points + (c.last_visit is distinct from d)::int,
                                      visits = c.visits + (c.last_visit is distinct from d)::int, last_visit = d
    returning c.points into p;
    update {{S}}.qm_bills set points = p where id = b.id returning * into b;
    -- Data minimisation (DPDP): forget guests who have not visited for a year.
    delete from {{S}}.qm_customers where last_visit < d - 365;
  end if;
  -- Everything at this table is paid: close the table so it shows Free.
  if not exists (select 1 from {{S}}.qm_orders where table_no = b.table_no and bill_id is null and status <> 'rejected')
     and not exists (select 1 from {{S}}.qm_bills where table_no = b.table_no and status = 'unpaid') then
    delete from {{S}}.qm_open_tables where table_no = b.table_no;
    update {{S}}.qm_groups set closed_at = now() where table_no = b.table_no and closed_at is null;
  end if;
  return to_jsonb(b);
end $$;

-- ---- billing without internet
-- Gives a billing device its own bill series.
create or replace function {{S}}.qm_offline_series(p_pin text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('billing', p_pin); n int;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  update {{S}}.qm_settings set offline_series = offline_series + 1 where id = 1 and offline_series < 9999 returning offline_series into n;
  if n is null then return jsonb_build_object('error', 'No more offline bill series.'); end if;
  return jsonb_build_object('series', 'F' || n);
end $$;

-- One thing that was done without internet. Returns null when saved (now or earlier), otherwise why not.
create or replace function {{S}}.qm_offline_op(p_pin text, op jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare s {{S}}.qm_settings; oid uuid; ts timestamptz;
  tb text := btrim(coalesce(op->>'table', '')); l jsonb; it {{S}}.qm_items; q int; pr numeric; lines jsonb := '[]'::jsonb; sub numeric := 0; num int; o {{S}}.qm_orders; b {{S}}.qm_bills;
  ids uuid[]; osum numeric; cnt int; busy int; disc numeric; taxable numeric; rate numeric; half numeric; exact numeric; r jsonb; odd boolean := false; force boolean;
begin
  -- Read inside the block, so a damaged entry is reported on its own and does not stop the others.
  oid := (op->>'id')::uuid; force := coalesce((op->>'force')::boolean, false);
  ts := least(now(), greatest(now() - interval '10 days', (op->>'at')::timestamptz));
  select * into s from {{S}}.qm_settings where id = 1 for update;
  if op->>'t' = 'table' then
    r := {{S}}.qm_set_table(p_pin, tb, true); return r->>'error';
  elsif op->>'t' = 'order' then
    if exists (select 1 from {{S}}.qm_orders where id = oid) then return null; end if;
    if tb = '' or char_length(tb) > 12 or jsonb_typeof(op->'items') is distinct from 'array' or jsonb_array_length(op->'items') not between 1 and 50 then return 'The order is not complete.'; end if;
    for l in select * from jsonb_array_elements(op->'items') loop
      q := (l->>'qty')::int; pr := round((l->>'price')::numeric, 2);
      if q not between 1 and 50 or pr not between 0 and 999999 or char_length(coalesce(l->>'name', '')) not between 1 and 90 then return 'A dish in this order is not valid.'; end if;
      lines := lines || (jsonb_build_object('id', l->>'id', 'name', l->>'name', 'price', pr, 'qty', q, 'veg', coalesce((l->>'veg')::boolean, true), 'prep', 10)
        || case when coalesce((l->>'half')::boolean, false) then '{"half": true}'::jsonb else '{}'::jsonb end || case when coalesce(l->>'note', '') <> '' then jsonb_build_object('note', left(l->>'note', 80)) else '{}'::jsonb end);
      sub := sub + pr * q;
    end loop;
    perform pg_advisory_xact_lock(hashtext('{{S}}.qm_order_number'));
    select coalesce(max(number), 0) + 1 into num from {{S}}.qm_orders where created_at >= (date_trunc('day', ts at time zone s.tz)) at time zone s.tz and created_at < (date_trunc('day', ts at time zone s.tz) + interval '1 day') at time zone s.tz;
    -- The kitchen got a printed KOT. Older orders are eaten already; a fresh one still shows on the kitchen screen, with a note.
    insert into {{S}}.qm_orders (id, number, table_no, name, note, items, subtotal, status, created_at, accepted_at, ready_at, served_at)
    values (oid, num, tb, left(coalesce(op->>'name', ''), 40), left(case when ts > now() - interval '15 minutes' then 'KOT already printed (no internet). ' else '' end || coalesce(op->>'note', ''), 300), lines, sub,
            case when ts > now() - interval '15 minutes' then 'placed' else 'served' end, ts, case when ts <= now() - interval '15 minutes' then ts end, case when ts <= now() - interval '15 minutes' then ts end, case when ts <= now() - interval '15 minutes' then ts end)
    returning * into o;
    if o.status = 'served' then perform {{S}}.qm_take_stock(oid); end if;
    return null;
  elsif op->>'t' = 'bill' then
    num := (op->>'n')::int;
    if coalesce(op->>'series', '') !~ '^F[0-9]{1,4}$' or substr(op->>'series', 2)::int > s.offline_series or num < 1 then return 'The bill number is not valid.'; end if;
    select * into b from {{S}}.qm_bills where id = oid;
    if found then
      if b.series <> '' then return null; end if;
      -- It was saved just before the internet dropped, but the guest holds the offline number: use that one, and
      -- keep the main number as a cancelled bill so the main series has no gap.
      update {{S}}.qm_bills set series = op->>'series', number = num where id = oid;
      insert into {{S}}.qm_bills (number, table_no, order_ids, lines, subtotal, discount, taxable, gst_rate, cgst, sgst, round_off, total, customer, status, created_at)
      values (b.number, b.table_no, '[]'::jsonb, b.lines, b.subtotal, b.discount, b.taxable, b.gst_rate, b.cgst, b.sgst, b.round_off, b.total, b.customer, 'cancelled', b.created_at);
      return null;
    end if;
    select array_agg(x::uuid) into ids from jsonb_array_elements_text(op->'order_ids') x;
    perform 1 from {{S}}.qm_orders where id = any(ids) for update;
    select count(*), count(bill_id), coalesce(sum(subtotal), 0) into cnt, busy, osum from {{S}}.qm_orders where id = any(ids);
    if jsonb_typeof(op->'lines') is distinct from 'array' or jsonb_array_length(op->'lines') not between 1 and 300 then return 'The bill is not complete.'; end if;
    for l in select * from jsonb_array_elements(op->'lines') loop
      q := (l->>'qty')::int; pr := round((l->>'price')::numeric, 2);
      if q not between 1 and 5000 or pr not between 0 and 999999 or char_length(coalesce(l->>'name', '')) not between 1 and 90 then return 'A line on this bill is not valid.'; end if;
      lines := lines || jsonb_build_object('name', l->>'name', 'price', pr, 'qty', q, 'amount', round(pr * q, 2)); sub := sub + round(pr * q, 2);
      select * into it from {{S}}.qm_items i where i.name = l->>'name' or i.name || ' (Half)' = l->>'name' limit 1;
      if not found or pr <> (case when it.name = l->>'name' then it.price else it.half_price end) then odd := true; end if;
    end loop;
    if not force then
      if busy > 0 then return 'These orders were already billed on another device.'; end if;
      if cnt <> coalesce(array_length(ids, 1), 0) or osum <> sub then return 'The orders of this table were changed on another device.'; end if;
    end if;
    rate := greatest(0, least(28, coalesce((op->>'gst_rate')::numeric, s.gst_rate)));
    disc := least(sub, greatest(0, round(coalesce((op->>'discount')::numeric, 0), 2))); taxable := sub - disc; half := round(taxable * rate / 200, 2); exact := taxable + half * 2;
    insert into {{S}}.qm_bills (id, series, number, table_no, order_ids, lines, subtotal, discount, taxable, gst_rate, cgst, sgst, round_off, total, customer, created_at, price_check)
    values (oid, op->>'series', num, left(tb, 12), op->'order_ids', lines, sub, disc, taxable, rate, half, half, round(exact) - exact, round(exact), left(btrim(coalesce(op->>'customer', '')), 60), ts, odd);
    update {{S}}.qm_orders set bill_id = oid, status = case when status in ('placed', 'preparing', 'ready') and ts < now() - interval '15 minutes' then 'served' else status end where id = any(ids) and bill_id is null;
    update {{S}}.qm_calls set done = true where table_no = tb and type = 'bill' and created_at <= ts;
    return null;
  elsif op->>'t' = 'pay' then
    select * into b from {{S}}.qm_bills where id = (op->>'bill')::uuid;
    if not found then return 'Its bill is not saved yet.'; end if;
    if b.status = 'paid' then return null; end if;
    r := {{S}}.qm_pay_bill(p_pin, b.id, op->>'method');
    if r ? 'error' then return r->>'error'; end if;
    update {{S}}.qm_bills set paid_at = ts where id = b.id;
    return null;
  end if;
  return 'Unknown action.';
exception
  when unique_violation then return 'This bill number is already used.';
  when invalid_text_representation or numeric_value_out_of_range or datetime_field_overflow or invalid_datetime_format or not_null_violation or check_violation or null_value_not_allowed then return 'This entry is damaged and could not be read.';
end $$;

-- Saves what a billing device did without internet, in order. Safe to send again: nothing is saved twice.
create or replace function {{S}}.qm_offline_sync(p_pin text, p_ops jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('billing', p_pin); op jsonb; out jsonb := '[]'::jsonb;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if jsonb_typeof(p_ops) is distinct from 'array' or jsonb_array_length(p_ops) > 60 then return jsonb_build_object('error', 'Too much at once.'); end if;
  for op in select * from jsonb_array_elements(p_ops) loop
    out := out || jsonb_build_object('k', op->>'k', 'error', {{S}}.qm_offline_op(p_pin, op));
  end loop;
  return jsonb_build_object('done', out);
end $$;

-- Cashier or manager opens a table when guests sit down, and closes it when they have left.
-- Closing also rejects QR orders from that table that nobody confirmed.
create or replace function {{S}}.qm_set_table(p_pin text, p_table text, p_open boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('billing', p_pin); n int;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  p_table := btrim(coalesce(p_table, ''));
  if p_table = '' or char_length(p_table) > 12 then return jsonb_build_object('error', 'Unknown table.'); end if;
  if p_open then
    insert into {{S}}.qm_open_tables (table_no, opened_by)
    values (p_table, left(coalesce(nullif(current_setting('envedine.member', true), ''), 'Owner'), 80))
    on conflict (table_no) do nothing;
  else
    delete from {{S}}.qm_open_tables where table_no = p_table;
    update {{S}}.qm_groups set closed_at = now() where table_no = p_table and closed_at is null;
    update {{S}}.qm_orders set status = 'rejected' where table_no = p_table and status = 'pending';
  end if;
  return jsonb_build_object('ok', true, 'open_tables', coalesce((select jsonb_agg(jsonb_build_object('table', t.table_no, 'opened_at', t.opened_at, 'opened_by', t.opened_by)) from {{S}}.qm_open_tables t), '[]'::jsonb));
end $$;

-- Split a table's bill by items: moves the chosen quantities to another table name (e.g. "6-B"), which is then
-- billed on its own. Moving everything moves the whole table. p_moves: [{"o": order id, "i": line index, "q": qty}].
create or replace function {{S}}.qm_split_table(p_pin text, p_table text, p_to text, p_moves jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('billing', p_pin); o {{S}}.qm_orders; l jsonb; idx int; q int; mq int;
  moved jsonb; kept jsonb; msub numeric; ksub numeric; n int := 0; ids jsonb := '[]'::jsonb;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  p_to := btrim(coalesce(p_to, ''));
  if p_to = '' or char_length(p_to) > 12 then return jsonb_build_object('error', 'Please give the new bill a short name, like ' || coalesce(p_table, '') || '-B.'); end if;
  if p_to = p_table then return jsonb_build_object('error', 'Choose a different name for the new bill.'); end if;
  if jsonb_typeof(p_moves) is distinct from 'array' then return jsonb_build_object('error', 'Choose the items to move.'); end if;
  if exists (select 1 from {{S}}.qm_bills where table_no = p_table and status = 'unpaid') then
    return jsonb_build_object('error', 'This table already has an unpaid bill. Cancel it first to split.');
  end if;
  if exists (select 1 from {{S}}.qm_bills where table_no = p_to and status = 'unpaid') then
    return jsonb_build_object('error', p_to || ' already has an unpaid bill. Cancel that bill first, or choose another table.');
  end if;
  for o in select * from {{S}}.qm_orders where table_no = p_table and bill_id is null and status not in ('rejected', 'pending') order by created_at for update loop
    moved := '[]'::jsonb; kept := '[]'::jsonb; msub := 0; ksub := 0;
    for l, idx in select e, (ord - 1)::int from jsonb_array_elements(o.items) with ordinality as x(e, ord) loop
      q := (l->>'qty')::int;
      select least(q, greatest(0, coalesce(sum((m->>'q')::int), 0)))::int into mq from jsonb_array_elements(p_moves) m
       where m->>'o' = o.id::text and (m->>'i')::int = idx;
      if mq > 0 then moved := moved || jsonb_set(l, '{qty}', to_jsonb(mq)); msub := msub + (l->>'price')::numeric * mq; end if;
      if q - mq > 0 then kept := kept || jsonb_set(l, '{qty}', to_jsonb(q - mq)); ksub := ksub + (l->>'price')::numeric * (q - mq); end if;
    end loop;
    if jsonb_array_length(moved) = 0 then continue; end if;
    n := n + 1;
    if jsonb_array_length(kept) = 0 then
      update {{S}}.qm_orders set table_no = p_to where id = o.id;
    else
      update {{S}}.qm_orders set items = kept, subtotal = ksub where id = o.id;
      insert into {{S}}.qm_orders (number, table_no, name, note, items, subtotal, status, prep_minutes, eta, created_at, accepted_at, ready_at, served_at, stock_done, group_id, group_no)
      values (o.number, p_to, o.name, '', moved, msub, o.status, o.prep_minutes, o.eta, o.created_at, o.accepted_at, o.ready_at, o.served_at, o.stock_done, o.group_id, o.group_no);
    end if;
  end loop;
  if n = 0 then return jsonb_build_object('error', 'Choose at least one item to move.'); end if;
  return jsonb_build_object('ok', true, 'orders', coalesce((select jsonb_agg(to_jsonb(x)) from {{S}}.qm_orders x
    where x.table_no in (p_table, p_to) and x.bill_id is null), '[]'::jsonb), 'removed', '[]'::jsonb);
exception when invalid_text_representation or numeric_value_out_of_range then
  return jsonb_build_object('error', 'Please check the quantities.');
end $$;

-- Only the owner can delete a bill, so staff cannot hide a sale.
create or replace function {{S}}.qm_cancel_bill(p_pin text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('owner', p_pin); b {{S}}.qm_bills;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  update {{S}}.qm_bills set status = 'cancelled' where id = p_id and status = 'unpaid' returning * into b;
  if not found then return jsonb_build_object('error', 'A paid bill cannot be cancelled.'); end if;
  if b.reward <> '' then
    update {{S}}.qm_customers set points = points + (select loyalty_goal from {{S}}.qm_settings where id = 1) where phone = b.phone;
  end if;
  update {{S}}.qm_orders set bill_id = null where bill_id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------- expenses, staff, attendance (admin PIN)
create or replace function {{S}}.qm_save_expense(p_pin text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('manage', p_pin); d jsonb := coalesce(p_data, '{}'::jsonb); e {{S}}.qm_expenses;
  t text := btrim(left(coalesce(d->>'title', ''), 80)); a numeric; dy date;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if t = '' then return jsonb_build_object('error', 'Please write what the money was spent on.'); end if;
  a := nullif(d->>'amount', '')::numeric;
  if a is null or a < 0 or a > 99999999 then return jsonb_build_object('error', 'Please enter the amount.'); end if;
  dy := coalesce(nullif(d->>'day', '')::date, current_date);
  if nullif(d->>'id', '') is not null and exists (select 1 from {{S}}.qm_expenses where id = (d->>'id')::uuid) then
    update {{S}}.qm_expenses set title = t, amount = round(a, 2), day = dy,
      category = coalesce(nullif(btrim(left(d->>'category', 30)), ''), 'Other') where id = (d->>'id')::uuid returning * into e;
  else
    insert into {{S}}.qm_expenses (day, title, category, amount)
    values (dy, t, coalesce(nullif(btrim(left(d->>'category', 30)), ''), 'Other'), round(a, 2)) returning * into e;
  end if;
  return to_jsonb(e);
exception when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
  return jsonb_build_object('error', 'Please check the date and amount.');
end $$;

create or replace function {{S}}.qm_delete_expense(p_pin text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('manage', p_pin);
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  delete from {{S}}.qm_expenses where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function {{S}}.qm_save_staff(p_pin text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('manage', p_pin); d jsonb := coalesce(p_data, '{}'::jsonb); x {{S}}.qm_staff;
  nm text := btrim(left(coalesce(d->>'name', ''), 60));
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if nm = '' then return jsonb_build_object('error', 'Please enter the name.'); end if;
  if nullif(d->>'id', '') is not null and exists (select 1 from {{S}}.qm_staff where id = (d->>'id')::uuid) then
    update {{S}}.qm_staff set name = nm, role = btrim(left(coalesce(d->>'role', ''), 30)), shift = btrim(left(coalesce(d->>'shift', ''), 30)),
      phone = btrim(left(coalesce(d->>'phone', ''), 20)), active = coalesce((d->>'active')::boolean, true)
    where id = (d->>'id')::uuid returning * into x;
  else
    if (select count(*) from {{S}}.qm_staff) >= 200 then return jsonb_build_object('error', 'Too many staff.'); end if;
    insert into {{S}}.qm_staff (name, role, shift, phone)
    values (nm, btrim(left(coalesce(d->>'role', ''), 30)), btrim(left(coalesce(d->>'shift', ''), 30)), btrim(left(coalesce(d->>'phone', ''), 20))) returning * into x;
  end if;
  return to_jsonb(x);
end $$;

-- p_status '' removes the mark for that day.
create or replace function {{S}}.qm_mark_attendance(p_pin text, p_staff uuid, p_day date, p_status text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('manage', p_pin); a {{S}}.qm_attendance;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if p_day is null or p_day > current_date + 1 then return jsonb_build_object('error', 'Attendance cannot be marked for a future day.'); end if;
  if coalesce(p_status, '') = '' then
    delete from {{S}}.qm_attendance where staff_id = p_staff and day = p_day;
    return jsonb_build_object('ok', true, 'removed', true);
  end if;
  if p_status not in ('present','half','absent','leave') then return jsonb_build_object('error', 'Unknown status.'); end if;
  if not exists (select 1 from {{S}}.qm_staff where id = p_staff) then return jsonb_build_object('error', 'Staff not found.'); end if;
  insert into {{S}}.qm_attendance (staff_id, day, status) values (p_staff, p_day, p_status)
  on conflict (staff_id, day) do update set status = excluded.status, at = now()
  returning * into a;
  return to_jsonb(a);
end $$;

-- ---------------------------------------------------------------- stock (owner or manager)
create or replace function {{S}}.qm_save_stock(p_pin text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('manage', p_pin); d jsonb := coalesce(p_data, '{}'::jsonb); k {{S}}.qm_stock;
  nm text := btrim(left(coalesce(d->>'name', ''), 60)); un text := coalesce(nullif(btrim(left(d->>'unit', 10)), ''), 'pcs');
  low numeric := greatest(0, coalesce(nullif(d->>'low_at', '')::numeric, 0)); q numeric := coalesce(nullif(d->>'qty', '')::numeric, 0);
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if nm = '' then return jsonb_build_object('error', 'Please enter the name.'); end if;
  if nullif(d->>'id', '') is not null and exists (select 1 from {{S}}.qm_stock where id = (d->>'id')::uuid) then
    update {{S}}.qm_stock set name = nm, unit = un, low_at = round(low, 3) where id = (d->>'id')::uuid returning * into k;
  else
    if (select count(*) from {{S}}.qm_stock) >= 300 then return jsonb_build_object('error', 'Too many stock items.'); end if;
    insert into {{S}}.qm_stock (name, unit, qty, low_at, full_at) values (nm, un, round(q, 3), round(low, 3), greatest(round(q, 3), 0)) returning * into k;
    if q <> 0 then insert into {{S}}.qm_stock_log (stock_id, change, qty_after, kind, note) values (k.id, k.qty, k.qty, 'new', 'Opening stock'); end if;
  end if;
  return to_jsonb(k);
exception when invalid_text_representation or numeric_value_out_of_range then
  return jsonb_build_object('error', 'Please check the numbers.');
end $$;

-- p_kind: 'buy' (add), 'use' (used or wasted: take away), 'count' (set to the counted amount)
create or replace function {{S}}.qm_stock_move(p_pin text, p_id uuid, p_kind text, p_amount numeric, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('manage', p_pin); k {{S}}.qm_stock; ch numeric; a numeric := round(coalesce(p_amount, 0), 3);
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if p_kind not in ('buy','use','count') or a < 0 or a > 9999999 then return jsonb_build_object('error', 'Please check the amount.'); end if;
  select * into k from {{S}}.qm_stock where id = p_id for update;
  if not found then return jsonb_build_object('error', 'Stock item not found.'); end if;
  ch := case p_kind when 'buy' then a when 'use' then -a else a - k.qty end;
  update {{S}}.qm_stock set qty = qty + ch, updated_at = now(),
    full_at = case when p_kind in ('buy','count') then greatest(qty + ch, case when p_kind = 'buy' then full_at else 0 end) else full_at end
  where id = p_id returning * into k;
  insert into {{S}}.qm_stock_log (stock_id, change, qty_after, kind, note) values (k.id, ch, k.qty, p_kind, left(btrim(coalesce(p_note, '')), 120));
  delete from {{S}}.qm_stock_log where at < now() - interval '120 days';
  return to_jsonb(k);
end $$;

create or replace function {{S}}.qm_delete_stock(p_pin text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('manage', p_pin);
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  delete from {{S}}.qm_stock where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- Everything for a report period (dates are the restaurant's local dates, both included).
create or replace function {{S}}.qm_range(p_pin text, p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('admin', p_pin); tz text := coalesce((select tz from {{S}}.qm_settings where id = 1), 'Asia/Kolkata');
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 92 then return jsonb_build_object('error', 'Please choose up to 3 months.'); end if;
  return jsonb_build_object(
    'bills', coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at) from {{S}}.qm_bills b
                       where (b.created_at at time zone tz)::date between p_from and p_to), '[]'::jsonb),
    'expenses', coalesce((select jsonb_agg(to_jsonb(e) order by e.day, e.created_at) from {{S}}.qm_expenses e where e.day between p_from and p_to), '[]'::jsonb),
    'attendance', coalesce((select jsonb_agg(to_jsonb(a)) from {{S}}.qm_attendance a where a.day between p_from and p_to), '[]'::jsonb),
    'staff', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at) from {{S}}.qm_staff x), '[]'::jsonb));
end $$;

-- First-time setup, run by you in the SQL Editor (the website cannot call it).
-- Adds or changes a team member (owner only). p_max and p_allowed come from the Envedine plan and are
-- set by the server, never by the browser: the most people allowed (0 = no limit) and which panels.
create or replace function {{S}}.qm_save_member(p_pin text, p_data jsonb, p_max int, p_allowed text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('admin', p_pin); d jsonb := coalesce(p_data, '{}'::jsonb); s {{S}}.qm_settings;
  nm text := btrim(coalesce(d->>'name', '')); pin text := coalesce(d->>'pin', ''); pan text[]; ok text[] := string_to_array(coalesce(p_allowed, ''), ',');
  mid uuid := nullif(d->>'id', '')::uuid; m {{S}}.qm_members;
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  if nm = '' or char_length(nm) > 40 then return jsonb_build_object('error', 'Please enter a name (up to 40 letters).'); end if;
  select coalesce(array_agg(distinct x), '{}') into pan from jsonb_array_elements_text(coalesce(d->'panels', '[]'::jsonb)) x;
  if cardinality(pan) = 0 then return jsonb_build_object('error', 'Tick at least one panel this person can open.'); end if;
  if not (pan <@ ok) then return jsonb_build_object('error', 'Your plan does not include some of these panels. Upgrade to Growth for the waiter panel and separate cashier logins.'); end if;
  if pin <> '' then
    if pin !~ '^\d{4,8}$' then return jsonb_build_object('error', 'PINs must be 4 to 8 digits.'); end if;
    select * into s from {{S}}.qm_settings where id = 1;
    if s.admin_pin_hash = {{X}}.crypt(pin, s.admin_pin_hash) then return jsonb_build_object('error', 'This is the owner PIN. Choose another.'); end if;
    if (s.kitchen_pin_hash <> '' and s.kitchen_pin_hash = {{X}}.crypt(pin, s.kitchen_pin_hash)) or (s.waiter_pin_hash <> '' and s.waiter_pin_hash = {{X}}.crypt(pin, s.waiter_pin_hash)) then
      return jsonb_build_object('error', 'This is a screen PIN from Settings. Choose another.');
    end if;
    if exists (select 1 from {{S}}.qm_members t where t.pin_key = {{S}}.qm_pin_key(pin) and t.id is distinct from mid) then
      return jsonb_build_object('error', 'Someone in your team already uses this PIN. Choose another.');
    end if;
  end if;
  if mid is null then
    if pin = '' then return jsonb_build_object('error', 'Please choose a PIN for this person.'); end if;
    if coalesce(p_max, 0) > 0 and (select count(*) from {{S}}.qm_members) >= p_max then
      return jsonb_build_object('error', 'Your plan allows up to ' || p_max || ' team members. Upgrade for more.');
    end if;
    insert into {{S}}.qm_members (name, pin_key, panels) values (nm, {{S}}.qm_pin_key(pin), pan) returning * into m;
  else
    update {{S}}.qm_members set name = nm, panels = pan,
      pin_key = case when pin <> '' then {{S}}.qm_pin_key(pin) else pin_key end,
      active = coalesce((d->>'active')::boolean, active)
    where qm_members.id = mid returning * into m;
    if not found then return jsonb_build_object('error', 'This person was not found.'); end if;
  end if;
  return jsonb_build_object('id', m.id, 'name', m.name, 'panels', m.panels, 'active', m.active, 'created_at', m.created_at);
exception when invalid_text_representation then
  return jsonb_build_object('error', 'Please check what you entered.');
end $$;

create or replace function {{S}}.qm_delete_member(p_pin text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare err text := {{S}}.qm_pin_error('admin', p_pin);
begin
  if err is not null then return jsonb_build_object('error', err); end if;
  delete from {{S}}.qm_members where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function {{S}}.qm_setup(p_name text, p_kitchen_pin text, p_admin_pin text)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if p_kitchen_pin !~ '^\d{4,8}$' or p_admin_pin !~ '^\d{4,8}$' then raise exception 'PINs must be 4 to 8 digits'; end if;
  if p_kitchen_pin = p_admin_pin then raise exception 'Use different PINs for the kitchen and the admin'; end if;
  insert into {{S}}.qm_settings (id, name, kitchen_pin_hash, admin_pin_hash)
  values (1, p_name, {{X}}.crypt(p_kitchen_pin, {{X}}.gen_salt('bf')), {{X}}.crypt(p_admin_pin, {{X}}.gen_salt('bf')))
  on conflict (id) do update set name = excluded.name,
    kitchen_pin_hash = excluded.kitchen_pin_hash, admin_pin_hash = excluded.admin_pin_hash, settings_version = {{S}}.qm_settings.settings_version + 1;
  delete from {{S}}.qm_pin_fails;
  return 'Done. Open admin.html, sign in with the admin PIN and fill in Settings and the Menu.';
end $$;


-- Every screen needs a PIN, even for the owner signed in on the website. The website login only
-- lets the owner choose (or reset) their own owner PIN; the random one from sign-up is never shown.
alter table {{S}}.qm_settings add column if not exists owner_pin_set boolean not null default false;

create or replace function {{S}}.qm_set_owner_pin(p_pin text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare p text := btrim(coalesce(p_pin, ''));
begin
  if coalesce(current_setting('envedine.owner', true), '') <> '1' then
    return jsonb_build_object('error', 'Log in to your Envedine account on this phone first.');
  end if;
  if p !~ '^\d{4,8}$' then return jsonb_build_object('error', 'PIN must be 4 to 8 digits.'); end if;
  if exists (select 1 from {{S}}.qm_members t where t.pin_key = {{S}}.qm_pin_key(p))
     or exists (select 1 from {{S}}.qm_settings s where id = 1 and ((s.kitchen_pin_hash <> '' and s.kitchen_pin_hash = {{X}}.crypt(p, s.kitchen_pin_hash)) or (s.waiter_pin_hash <> '' and s.waiter_pin_hash = {{X}}.crypt(p, s.waiter_pin_hash)))) then
    return jsonb_build_object('error', 'This PIN is already used for another screen or person. Choose another.');
  end if;
  update {{S}}.qm_settings set admin_pin_hash = {{X}}.crypt(p, {{X}}.gen_salt('bf')), owner_pin_set = true,
    settings_version = settings_version + 1 where id = 1;
  return jsonb_build_object('ok', true);
end $$;
