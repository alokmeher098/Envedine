import { NextResponse } from 'next/server';
import { one, q } from '@/lib/db';
import { verifyCode } from '@/lib/totp';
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
  const a = await one<{ id: string; password_hash: string; totp_enabled: boolean; totp_secret: string; totp_last: string }>(
    'select id, password_hash, totp_enabled, totp_secret, totp_last from accounts where email = $1', [email]);
  // Compare even when the account does not exist, so timing does not reveal which emails are registered.
  const ok = await checkPassword(password, a?.password_hash ?? '$2b$10$Xous4fCMh/J8p8F67YFvw.YXh0jJKIyJ3n2HgsEtgEf57MfZVYdg.');
  if (!a || !ok) { await audit(a?.id ?? null, 'login.failed', email); return NextResponse.json({ error: 'Wrong email or password.' }, { status: 401 }); }
  // Two-step sign-in: after the right password, the 6-digit code from the authenticator app.
  if (a.totp_enabled) {
    if (!b.code) return NextResponse.json({ need2fa: true });
    const step = verifyCode(a.totp_secret, String(b.code), Number(a.totp_last));
    if (!step) { await audit(a.id, 'login.2fa_failed'); return NextResponse.json({ error: 'Wrong code. Use the 6-digit code from your authenticator app.', need2fa: true }, { status: 401 }); }
    await q('update accounts set totp_last = $2 where id = $1', [a.id, step]);
  }
  await startSession(a.id, email);
  await audit(a.id, 'login');
  return NextResponse.json({ ok: true, redirect: '/account' });
}
