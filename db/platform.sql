-- Envedine platform tables: owner accounts, restaurants, subscriptions, payments and website leads.
-- Each restaurant's own data (menu, orders, bills, stock...) lives in its own schema, created from
-- db/tenant.sql. Run by scripts/migrate.mjs. Safe to run again.

create table if not exists accounts (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email) and char_length(email) between 3 and 200),
  name text not null check (char_length(name) between 1 and 80),
  phone text not null default '' check (char_length(phone) <= 20),
  password_hash text not null,
  is_superadmin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token_hash text primary key,
  account_id uuid not null references accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists sessions_account on sessions (account_id);

create table if not exists restaurants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$'),
  schema_name text not null unique check (schema_name ~ '^r_[a-z0-9]{8,32}$'),
  name text not null check (char_length(name) between 1 and 80),
  city text not null default '' check (char_length(city) <= 60),
  owner_id uuid not null references accounts(id),
  plan text not null default 'growth' check (plan in ('cart','starter','growth','pro')),
  billing text not null default 'monthly' check (billing in ('monthly','yearly')),
  status text not null default 'trial' check (status in ('trial','active','suspended','cancelled')),
  trial_ends_at timestamptz not null default now() + interval '14 days',
  paid_until timestamptz,
  razorpay_subscription_id text,
  created_at timestamptz not null default now()
);
create index if not exists restaurants_owner on restaurants (owner_id);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  plan text not null check (plan in ('cart','starter','growth','pro')),
  billing text not null check (billing in ('monthly','yearly')),
  amount numeric(10,2) not null check (amount >= 0),
  method text not null check (method in ('upi','razorpay','manual')),
  reference text not null default '' check (char_length(reference) <= 80),
  status text not null default 'pending' check (status in ('pending','paid','rejected')),
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists payments_restaurant on payments (restaurant_id, created_at desc);
create unique index if not exists payments_reference_once on payments (method, reference) where reference <> '' and status <> 'rejected';

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  phone text not null check (char_length(phone) between 6 and 20),
  restaurant text not null default '' check (char_length(restaurant) <= 80),
  city text not null default '' check (char_length(city) <= 60),
  message text not null default '' check (char_length(message) <= 600),
  status text not null default 'new' check (status in ('new','called','won','lost')),
  created_at timestamptz not null default now()
);

-- Simple rate limiting (login, sign-up, contact form) by key, e.g. 'login:<ip>'.
create table if not exists hits (
  key text not null,
  at timestamptz not null default now()
);
create index if not exists hits_key_at on hits (key, at);

-- ---------------------------------------------------------------- DPDP Act 2023 (India)
-- Consent: what the owner agreed to, when, and to which version of the privacy notice.
alter table accounts add column if not exists consent_at timestamptz;
alter table accounts add column if not exists privacy_version text not null default '';
alter table accounts add column if not exists marketing_consent boolean not null default false;
alter table leads add column if not exists consent_at timestamptz;

-- Requests from Data Principals: access/export, correction, erasure, consent withdrawal, grievance.
-- Kept so the Grievance Officer can answer within the time the law requires.
create table if not exists data_requests (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references accounts(id) on delete set null,
  email text not null default '',
  kind text not null check (kind in ('access','correction','erasure','withdraw','grievance','nominate')),
  details text not null default '' check (char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open','done','rejected')),
  response text not null default '' check (char_length(response) <= 2000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists data_requests_open on data_requests (status, created_at);

-- Security log (DPDP Rules: keep logs to detect and investigate misuse, at least one year).
create table if not exists audit_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  account_id uuid,
  action text not null check (char_length(action) <= 60),
  detail text not null default '' check (char_length(detail) <= 500),
  ip text not null default '' check (char_length(ip) <= 60)
);
create index if not exists audit_log_at on audit_log (at);
create index if not exists audit_log_account on audit_log (account_id, at desc);

-- Keep payment records when a restaurant is deleted (tax law), without personal data.
alter table payments drop constraint if exists payments_restaurant_id_fkey;
alter table payments alter column restaurant_id drop not null;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'payments_restaurant_fk') then
    alter table payments add constraint payments_restaurant_fk foreign key (restaurant_id) references restaurants(id) on delete set null;
  end if;
end $$;

-- Restaurants deleted at the owner's request: data schema dropped, row kept for payment records.
alter table restaurants add column if not exists deleted_at timestamptz;

-- Hosts such as Supabase publish the public schema through a web API. Row level security with no
-- policies keeps these tables closed to it; the app's own database user owns them and is not affected.
do $$ declare t text; begin
  foreach t in array array['accounts','sessions','restaurants','payments','leads','hits','data_requests','audit_log'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- Two-step sign-in (authenticator app codes). totp_last stops the same code being used twice.
alter table accounts add column if not exists totp_secret text not null default '';
alter table accounts add column if not exists totp_enabled boolean not null default false;
alter table accounts add column if not exists totp_last bigint not null default 0;

-- Two-step sign-in by a 6-digit code sent by email or SMS (twofa_method: '', 'email' or 'sms').
alter table accounts add column if not exists twofa_method text not null default '' check (twofa_method in ('', 'email', 'sms'));
create table if not exists login_codes (
  id bigserial primary key,
  account_id uuid not null references accounts(id) on delete cascade,
  purpose text not null check (purpose in ('login', 'setup', 'disable')),
  channel text not null check (channel in ('email', 'sms')),
  code_hash text not null,
  attempts int not null default 0,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists login_codes_account on login_codes (account_id, purpose, created_at desc);
alter table login_codes enable row level security;

-- Teams: every restaurant has a team code. Staff join with their own Envedine account and the owner
-- approves them with a role. The plan decides how many can join (see TEAM in lib/plans.ts).
create or replace function gen_team_code() returns text language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 6);
$$;
alter table restaurants add column if not exists team_code text;
update restaurants set team_code = public.gen_team_code() where team_code is null;
alter table restaurants alter column team_code set default public.gen_team_code();
create unique index if not exists restaurants_team_code on restaurants (team_code);
create table if not exists team_members (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  account_id uuid not null references accounts(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'active', 'rejected', 'left')),
  member_id uuid, -- the restaurant's own team row (qm_members.id) once approved
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (restaurant_id, account_id)
);
create index if not exists team_members_account on team_members (account_id);
alter table team_members enable row level security;

-- Food Cart plan (added later): widen the plan checks on databases created before it.
alter table restaurants drop constraint if exists restaurants_plan_check;
alter table restaurants add constraint restaurants_plan_check check (plan in ('cart','starter','growth','pro'));
alter table payments drop constraint if exists payments_plan_check;
alter table payments add constraint payments_plan_check check (plan in ('cart','starter','growth','pro'));
