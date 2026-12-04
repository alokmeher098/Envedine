import { NextResponse } from 'next/server';
import { one, q } from '@/lib/db';
import { audit, currentAccount, rateLimit } from '@/lib/auth';
import { checkCode, mask, phoneDigits, sendCode, type Channel } from '@/lib/otp';

export const runtime = 'nodejs';
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

// Two-step sign-in settings.
//  send    {method}        send a code to check the email/phone works (or, when on, to turn it off)
//  enable  {method, code}  turn on with the code just received
//  disable {code}          turn off with a code sent to the current method
export async function POST(req: Request) {
  const a = await currentAccount();
  if (!a) return bad('Please log in again.', 401);
  if (!(await rateLimit('2fa:' + a.id, 20, 900))) return bad('Too many tries. Please wait 15 minutes.', 429);
  const b = (await req.json().catch(() => ({}))) as { action?: string; method?: string; code?: string };
  const row = await one<{ twofa_method: '' | Channel; phone: string }>('select twofa_method, phone from accounts where id = $1', [a.id]);
  if (!row) return bad('Account not found.', 404);
  const to = (ch: Channel) => (ch === 'sms' ? row.phone : a.email);

  if (b.action === 'send') {
    if (row.twofa_method) {
      const err = await sendCode(a.id, 'disable', row.twofa_method, to(row.twofa_method));
      return err ? bad(err) : NextResponse.json({ sentTo: mask(row.twofa_method, to(row.twofa_method)) });
    }
    const ch = b.method === 'sms' ? 'sms' : 'email';
    const err = await sendCode(a.id, 'setup', ch, to(ch));
    return err ? bad(err) : NextResponse.json({ sentTo: mask(ch, to(ch)) });
  }
  if (b.action === 'enable') {
    const ch = await checkCode(a.id, 'setup', String(b.code || ''));
    if (!ch) return bad('Wrong or expired code.');
    await q('update accounts set twofa_method = $2 where id = $1', [a.id, ch]);
    await audit(a.id, '2fa.enabled', ch);
    return NextResponse.json({ ok: true, method: ch });
  }
  if (b.action === 'disable') {
    if (!row.twofa_method) return NextResponse.json({ ok: true });
    if (!(await checkCode(a.id, 'disable', String(b.code || '')))) return bad('Wrong or expired code.');
    await q(`update accounts set twofa_method = '' where id = $1`, [a.id]);
    await audit(a.id, '2fa.disabled');
    return NextResponse.json({ ok: true });
  }
  return bad('Unknown action.');
}
