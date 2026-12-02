// Sets up or updates the Envedine database: platform tables, then every restaurant's schema.
// Usage: DATABASE_URL=postgres://... node scripts/migrate.mjs     (safe to run any time)
import fs from 'fs';
import path from 'path';
import pg from 'pg';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
let client;
for (let i = 0; ; i++) {
  client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  try { await client.connect(); break; } catch (e) {
    await client.end().catch(() => {});
    if (i >= 30) throw e;
    console.log('Waiting for the database…'); await new Promise((r) => setTimeout(r, 2000));
  }
}

await client.query('create extension if not exists pgcrypto');
await client.query(fs.readFileSync(path.join(root, 'db', 'platform.sql'), 'utf8'));
const x = (await client.query(`select n.nspname from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'pgcrypto'`)).rows[0].nspname;
const tpl = fs.readFileSync(path.join(root, 'db', 'tenant.sql'), 'utf8');
const { rows } = await client.query('select schema_name from restaurants where deleted_at is null order by created_at');
for (const r of rows) {
  if (!/^r_[a-z0-9]{8,32}$/.test(r.schema_name)) continue;
  await client.query('begin');
  await client.query(tpl.split('{{S}}').join(`"${r.schema_name}"`).split('{{X}}').join(`"${x}"`));
  await client.query('commit');
}
console.log(`Database ready. Restaurants updated: ${rows.length}`);
await client.end();
