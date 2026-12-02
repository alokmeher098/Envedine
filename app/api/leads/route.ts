import { NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { clientIp, rateLimit } from '@/lib/auth';

export const runtime = 'nodejs';

// Contact form on the home page ("Request a call back").
export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ error: 'Please fill in the form.' }, { status: 400 }); }
  const s = (k: string, max: number) => String(b[k] ?? '').trim().slice(0, max);
  const name = s('name', 80), phone = s('phone', 20), restaurant = s('restaurant', 80), city = s('city', 60), message = s('message', 600);
  if (!name) return NextResponse.json({ error: 'Please enter your name.' }, { status: 400 });
  if (!/^[+\d][\d\s-]{5,18}$/.test(phone)) return NextResponse.json({ error: 'Please enter a valid phone number.' }, { status: 400 });
  if (b.consent !== true) return NextResponse.json({ error: 'Please allow us to call you about Envedine.' }, { status: 400 });
  if (!(await rateLimit('lead:' + (await clientIp()), 5, 3600))) return NextResponse.json({ error: 'Thanks, we already have your request.' }, { status: 429 });
  await q('insert into leads (name, phone, restaurant, city, message, consent_at) values ($1, $2, $3, $4, $5, now())', [name, phone, restaurant, city, message]);
  return NextResponse.json({ ok: true });
}
