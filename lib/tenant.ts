import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { PoolClient } from 'pg';

// Each restaurant gets its own Postgres schema (r_xxxxxxxxxxxx) holding the tables and functions
// from db/tenant.sql. Its data is fully separate from every other restaurant.

let template: string | null = null;
function tenantTemplate() {
  if (!template) template = fs.readFileSync(path.join(process.cwd(), 'db', 'tenant.sql'), 'utf8');
  return template;
}

export function newSchemaName() {
  return 'r_' + crypto.randomBytes(6).toString('hex');
}

export function isSchemaName(s: string) {
  return /^r_[a-z0-9]{8,32}$/.test(s);
}

export async function cryptoSchema(c: PoolClient): Promise<string> {
  await c.query('create extension if not exists pgcrypto');
  const r = await c.query(`select n.nspname from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'pgcrypto'`);
  return r.rows[0].nspname as string;
}

// Creates (or updates) a restaurant's schema. Safe to run again: data is kept.
export async function installTenant(c: PoolClient, schema: string) {
  if (!isSchemaName(schema)) throw new Error('bad schema name');
  const x = await cryptoSchema(c);
  const sql = tenantTemplate().split('{{S}}').join(`"${schema}"`).split('{{X}}').join(`"${x}"`);
  await c.query(sql);
}

export function slugify(name: string) {
  const s = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return s.length >= 3 ? s : (s + '-restaurant').replace(/^-/, '');
}

function randomPin(): string {
  return String(crypto.randomInt(100000, 1000000));
}

// Creates a new restaurant's schema and sets it up with its name and random PINs.
// The owner never needs these PINs: signed in on the website they act as the owner,
// and they choose the kitchen, manager and cashier PINs in Admin → Settings.
export async function provisionRestaurant(c: PoolClient, schema: string, name: string, city: string) {
  await installTenant(c, schema);
  let k = randomPin(), a = randomPin();
  while (a === k) a = randomPin();
  await c.query(`select "${schema}".qm_setup($1, $2, $3)`, [name, k, a]);
  await c.query(`update "${schema}".qm_settings set address = $1, upi_name = '', tables = 10, color = '#17171c' where id = 1`, [city.slice(0, 160)]);
}
