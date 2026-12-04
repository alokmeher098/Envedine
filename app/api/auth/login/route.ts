import { NextResponse } from 'next/server';
import { one } from '@/lib/db';
import { checkCode, mask, sendCode, type Channel } from '@/lib/otp';
import { audit, checkPassword, clientIp, rateLimit, startSession } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ error: 'Please enter your email and password.' }, { status: 400 }); }
  const email = String(b.email ?? '').trim().toLowerCase().slice(0, 200), password = String(b.password ?? '').slice(0, 200);
  const ip = await clientIp();
  if (!(await rateLimit('login:' + ip, 20, 900)) || !(await rateLimit('login:' + email, 10, 900))) {
    return NextResponse.json({ error: 'Too many attempts. Please wait 15 minutes.' }, { status: 429 });
  }
  const a = await one<{ id: string; password_hash: string; twofa_method: '' | Channel; phone: string }>(
    'select id, password_hash, twofa_method, phone from accounts where email = $1', [email]);
  // Compare even when the account does not exist, so timing does not reveal which emails are registered.
  const ok = await checkPassword(password, a?.password_hash ?? '$2b$10$Xous4fCMh/J8p8F67YFvw.YXh0jJKIyJ3n2HgsEtgEf57MfZVYdg.');
  if (!a || !ok) { await audit(a?.id ?? null, 'login.failed', email); return NextResponse.json({ error: 'Wrong email or password.' }, { status: 401 }); }
  // Two-step sign-in: after the right password, a 6-digit code sent by email or SMS.
  if (a.twofa_method) {
    const ch = a.twofa_method, to = ch === 'sms' ? a.phone : email;
    if (!b.code || b.resend) {
      const err = await sendCode(a.id, 'login', ch, to);
      if (err) return NextResponse.json({ error: err }, { status: 429 });
      return NextResponse.json({ need2fa: true, sentTo: mask(ch, to), via: ch });
    }
    if (!(await checkCode(a.id, 'login', String(b.code)))) {
      await audit(a.id, 'login.2fa_failed');
      return NextResponse.json({ error: 'Wrong or expired code. Tap “Send a new code” to get another.', need2fa: true, sentTo: mask(ch, to), via: ch }, { status: 401 });
    }
  }
  await startSession(a.id, email);
  await audit(a.id, 'login');
  return NextResponse.json({ ok: true, redirect: '/account' });
}
