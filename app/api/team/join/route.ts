import { NextResponse } from 'next/server';
import { one, tx } from '@/lib/db';
import { audit, clientIp, currentAccount, hashPassword, rateLimit, startSession } from '@/lib/auth';
import { PRIVACY_VERSION } from '@/lib/site';

export const runtime = 'nodejs';

const bad = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

// A staff member asks to join a restaurant's team with its team code. New staff create their login here.
export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return bad('Please fill in the form.'); }
  const s = (k: string, max: number) => String(b[k] ?? '').trim().slice(0, max);
  const code = s('code', 20).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z0-9]{6}$/.test(code)) return bad('Please type the 6-letter team code the owner gave you.');
  if (!(await rateLimit('join:' + (await clientIp()), 20, 3600))) return bad('Too many tries from this network. Please try again later.', 429);
  const r = await one<{ id: string; name: string; owner_id: string }>(`select id, name, owner_id from restaurants where team_code = $1 and deleted_at is null`, [code]);
  if (!r) return bad('No restaurant has this team code. Please check it with the owner.', 404);

  let me = await currentAccount();
  if (!me) {
    const name = s('name', 80), phone = s('phone', 20), email = s('email', 200).toLowerCase(), password = String(b.password ?? '');
    if (!name) return bad('Please enter your name.');
    if (!/^[+\d][\d\s-]{7,18}$/.test(phone)) return bad('Please enter a valid mobile number.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('Please enter a valid email.');
    if (password.length < 8 || password.length > 200) return bad('Password must be at least 8 characters.');
    if (b.agree !== true) return bad('Please read and accept the Terms and Privacy notice.');
    if (b.adult !== true) return bad('Please confirm you are 18 or older.');
    if (await one('select 1 from accounts where email = $1', [email])) return bad('An account with this email already exists. Please log in first, then join with the code.', 409);
    const hash = await hashPassword(password);
    const id = await tx(async (c) => (await c.query(
      `insert into accounts (email, name, phone, password_hash, consent_at, privacy_version) values ($1, $2, $3, $4, now(), $5) returning id`,
      [email, name, phone, hash, PRIVACY_VERSION])).rows[0].id as string);
    await startSession(id, email);
    await audit(id, 'signup', `staff; consent ${PRIVACY_VERSION}`);
    me = { id, email, name, phone, is_superadmin: false };
  }
  if (me.id === r.owner_id) return bad('You own this restaurant, so you are already its leader.');
  const t = await one<{ status: string }>(
    `insert into team_members (restaurant_id, account_id) values ($1, $2)
     on conflict (restaurant_id, account_id) do update set status = case when team_members.status in ('rejected', 'left') then 'pending' else team_members.status end,
       created_at = case when team_members.status in ('rejected', 'left') then now() else team_members.created_at end
     returning status`, [r.id, me.id]);
  await audit(me.id, 'team.join', `${r.name}: ${t?.status}`);
  return NextResponse.json({ ok: true, status: t?.status, restaurant: r.name, redirect: '/account' });
}
