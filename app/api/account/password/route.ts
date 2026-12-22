import { NextResponse } from 'next/server';
import { one, q } from '@/lib/db';
import { audit, checkPassword, currentAccount, endOtherSessions, hashPassword, rateLimit } from '@/lib/auth';

export const runtime = 'nodejs';
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

// Changes the password and logs out every other phone and computer, so a stolen login stops working.
export async function POST(req: Request) {
  const a = await currentAccount();
  if (!a) return bad('Please log in again.', 401);
  if (!(await rateLimit('password:' + a.id, 8, 900))) return bad('Too many tries. Please wait 15 minutes.', 429);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const current = String(b?.current ?? '').slice(0, 200), password = String(b?.password ?? '');
  if (password.length < 8 || password.length > 200) return bad('The new password must be at least 8 characters.');
  const row = await one<{ password_hash: string }>('select password_hash from accounts where id = $1', [a.id]);
  if (!row || !(await checkPassword(current, row.password_hash))) {
    await audit(a.id, 'password.failed');
    return bad('Your current password is wrong.');
  }
  await q('update accounts set password_hash = $2 where id = $1', [a.id, await hashPassword(password)]);
  await endOtherSessions(a.id);
  await audit(a.id, 'password.changed');
  return NextResponse.json({ ok: true });
}
