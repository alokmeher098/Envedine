import { NextResponse } from 'next/server';
import { tx } from '@/lib/db';
import { audit, clientIp, hashPassword, rateLimit, startSession } from '@/lib/auth';
import { newSchemaName, provisionRestaurant, slugify } from '@/lib/tenant';
import { PRIVACY_VERSION } from '@/lib/site';

export const runtime = 'nodejs';

const bad = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return bad('Please fill in the form.'); }
  const s = (k: string, max: number) => String(b[k] ?? '').trim().slice(0, max);
  const restaurant = s('restaurant', 80), name = s('name', 80), city = s('city', 60), phone = s('phone', 20);
  const email = s('email', 200).toLowerCase(), password = String(b.password ?? '');

  if (!restaurant) return bad('Please enter your restaurant or cafe name.');
  if (!name) return bad('Please enter your name.');
  if (!/^[+\d][\d\s-]{7,18}$/.test(phone)) return bad('Please enter a valid mobile number.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('Please enter a valid email.');
  if (password.length < 8) return bad('Password must be at least 8 characters.');
  if (password.length > 200) return bad('Password is too long.');
  if (b.agree !== true) return bad('Please read and accept the Terms and Privacy notice.');
  if (b.adult !== true) return bad('Please confirm you are 18 or older and allowed to sign up for this business.');
  const marketing = b.marketing === true;
  if (!(await rateLimit('signup:' + (await clientIp()), 5, 3600))) return bad('Too many sign-ups from this network. Please try again later.', 429);

  const hash = await hashPassword(password);
  try {
    const out = await tx(async (c) => {
      const exists = await c.query('select 1 from accounts where email = $1', [email]);
      if (exists.rowCount) throw Object.assign(new Error('An account with this email already exists. Please log in.'), { user: true });
      const acc = await c.query(
        `insert into accounts (email, name, phone, password_hash, consent_at, privacy_version, marketing_consent) values ($1, $2, $3, $4, now(), $5, $6) returning id`,
        [email, name, phone, hash, PRIVACY_VERSION, marketing]);
      const base = slugify(restaurant);
      // Two restaurants with the same name at the same moment wait for each other instead of getting the same link.
      await c.query('select pg_advisory_xact_lock(hashtext($1))', ['slug:' + base]);
      let slug = base;
      for (let i = 2; (await c.query('select 1 from restaurants where slug = $1', [slug])).rowCount; i++) slug = `${base}-${i}`.slice(0, 50);
      const schema = newSchemaName();
      const plan = b.kind === 'cart' ? 'cart' : 'growth';
      await c.query(`insert into restaurants (slug, schema_name, name, city, owner_id, plan) values ($1, $2, $3, $4, $5, $6)`, [slug, schema, restaurant, city, acc.rows[0].id, plan]);
      await provisionRestaurant(c, schema, restaurant, city);
      // One person runs a food cart, so QR orders go straight to the kitchen.
      if (plan === 'cart') await c.query(`update "${schema}".qm_settings set confirm_orders = false, table_service = false`);
      return { accountId: acc.rows[0].id as string, slug };
    });
    await startSession(out.accountId, email);
    await audit(out.accountId, 'signup', `restaurant ${out.slug}; consent ${PRIVACY_VERSION}; marketing ${marketing}`);
    return NextResponse.json({ ok: true, redirect: '/account' });
  } catch (e) {
    const err = e as Error & { user?: boolean; code?: string };
    if (err.user) return bad(err.message, 409);
    if (err.code === '23505') return bad('An account with this email already exists. Please log in.', 409);
    console.error('signup failed', err);
    return bad('Could not create your account. Please try again.', 500);
  }
}
