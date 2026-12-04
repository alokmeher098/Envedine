import { NextResponse } from 'next/server';
import { audit, currentAccount, rateLimit } from '@/lib/auth';
import { superKeyMatches, unlockSuper } from '@/lib/superadmin';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const a = await currentAccount();
  if (!a?.is_superadmin) return NextResponse.json({ error: 'Not allowed.' }, { status: 403 });
  if (!(await rateLimit('sakey:' + a.id, 5, 3600))) return NextResponse.json({ error: 'Too many tries. Please wait an hour.' }, { status: 429 });
  const b = (await req.json().catch(() => ({}))) as { key?: string };
  if (!superKeyMatches(String(b.key || ''))) {
    await audit(a.id, 'admin.unlock.failed');
    return NextResponse.json({ error: 'Wrong key.' }, { status: 401 });
  }
  await unlockSuper(a.id);
  await audit(a.id, 'admin.unlock');
  return NextResponse.json({ ok: true });
}
