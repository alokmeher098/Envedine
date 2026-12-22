import { NextResponse } from 'next/server';
import { tx } from '@/lib/db';
import { audit, currentAccount, rateLimit } from '@/lib/auth';
import { ownedBy } from '@/lib/restaurant';
import { newSchemaName, provisionRestaurant, slugify } from '@/lib/tenant';

export const runtime = 'nodejs';

const MAX_OUTLETS = 25;
const bad = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

// Adds another outlet (branch) to the owner's account. It can copy the menu and look of an existing outlet.
export async function POST(req: Request) {
  const a = await currentAccount();
  if (!a) return bad('Please log in again.', 401);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return bad('Please fill in the form.'); }
  const name = String(b.name ?? '').trim().slice(0, 80), city = String(b.city ?? '').trim().slice(0, 60);
  if (!name) return bad('Please enter the outlet name, for example "Midtown Cafe, Patia".');
  if (!(await rateLimit('outlet:' + a.id, 10, 3600))) return bad('Too many outlets added. Please try again later.', 429);
  const mine = await ownedBy(a.id);
  if (mine.length >= MAX_OUTLETS) return bad(`You can have up to ${MAX_OUTLETS} outlets. Please contact us for more.`);
  const from = b.copyFrom ? mine.find((r) => r.slug === String(b.copyFrom)) : undefined;
  if (b.copyFrom && !from) return bad('Choose one of your own outlets to copy from.');
  try {
    const slug = await tx(async (c) => {
      const base = slugify(name);
      // Two restaurants with the same name at the same moment wait for each other instead of getting the same link.
      await c.query('select pg_advisory_xact_lock(hashtext($1))', ['slug:' + base]);
      let s = base;
      for (let i = 2; (await c.query('select 1 from restaurants where slug = $1', [s])).rowCount; i++) s = `${base}-${i}`.slice(0, 50);
      const schema = newSchemaName();
      await c.query(`insert into restaurants (slug, schema_name, name, city, owner_id) values ($1, $2, $3, $4, $5)`, [s, schema, name, city, a.id]);
      await provisionRestaurant(c, schema, name, city);
      if (from) {
        const S = `"${schema}"`, F = `"${from.schema_name}"`;
        // Menu: dishes, prices, photos, half plates. Recipes are left out because stock is separate per outlet.
        await c.query(`insert into ${S}.qm_items (name, description, category, price, veg, bestseller, available, prep, emoji, photo, sort, half_price, full_qty, half_qty)
                       select name, description, category, price, veg, bestseller, true, prep, emoji, photo, sort, half_price, full_qty, half_qty from ${F}.qm_items`);
        // Look and bill settings. GSTIN, FSSAI, address, phone and UPI ID stay empty: each branch sets its own.
        await c.query(`update ${S}.qm_settings n set tagline = o.tagline, logo = o.logo, color = o.color, currency = o.currency, gst_rate = o.gst_rate,
                         bill_footer = o.bill_footer, tables = o.tables, tz = o.tz, confirm_orders = o.confirm_orders, table_service = o.table_service,
                         loyalty_goal = o.loyalty_goal, loyalty_pct = o.loyalty_pct, loyalty_text = o.loyalty_text, menu_version = n.menu_version + 1
                       from ${F}.qm_settings o where n.id = 1 and o.id = 1`);
      }
      return s;
    });
    await audit(a.id, 'outlet_add', `restaurant ${slug}${from ? '; copied from ' + from.slug : ''}`);
    return NextResponse.json({ ok: true, slug, redirect: '/account?o=' + slug });
  } catch (e) {
    console.error('add outlet failed', e);
    return bad('Could not add the outlet. Please try again.', 500);
  }
}
