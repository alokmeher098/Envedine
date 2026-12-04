import { NextResponse } from 'next/server';
import { one, q } from '@/lib/db';
import { audit, currentAccount, rateLimit } from '@/lib/auth';
import { newSecret, otpauthUrl, verifyCode } from '@/lib/totp';

export const runtime = 'nodejs';
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

// Turn two-step sign-in on or off. 'start' makes a new secret (not active until a code is confirmed).
export async function POST(req: Request) {
  const a = await currentAccount();
  if (!a) return bad('Please log in again.', 401);
  if (!(await rateLimit('2fa:' + a.id, 15, 900))) return bad('Too many tries. Please wait 15 minutes.', 429);
  const b = (await req.json().catch(() => ({}))) as { action?: string; code?: string };
  const row = await one<{ totp_secret: string; totp_enabled: boolean; totp_last: string }>('select totp_secret, totp_enabled, totp_last from accounts where id = $1', [a.id]);
  if (!row) return bad('Account not found.', 404);

  if (b.action === 'start') {
    if (row.totp_enabled) return bad('Two-step sign-in is already on.');
    const secret = newSecret();
    await q('update accounts set totp_secret = $2 where id = $1', [a.id, secret]);
    return NextResponse.json({ secret, url: otpauthUrl(secret, a.email) });
  }
  const step = verifyCode(row.totp_secret, String(b.code || ''), Number(row.totp_last));
  if (b.action === 'enable') {
    if (!step) return bad('Wrong code. Check the time on your phone is correct and try the newest code.');
    await q('update accounts set totp_enabled = true, totp_last = $2 where id = $1', [a.id, step]);
    await audit(a.id, '2fa.enabled');
    return NextResponse.json({ ok: true });
  }
  if (b.action === 'disable') {
    if (!row.totp_enabled) return NextResponse.json({ ok: true });
    if (!step) return bad('Wrong code.');
    await q(`update accounts set totp_enabled = false, totp_secret = '', totp_last = 0 where id = $1`, [a.id]);
    await audit(a.id, '2fa.disabled');
    return NextResponse.json({ ok: true });
  }
  return bad('Unknown action.');
}
