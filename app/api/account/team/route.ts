import { NextResponse } from 'next/server';
import { one } from '@/lib/db';
import { audit, currentAccount } from '@/lib/auth';
import { forgetSlug, ownedBy } from '@/lib/restaurant';
import { approve, reject, ROLES, type Role } from '@/lib/team';

export const runtime = 'nodejs';

const bad = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

// The owner approves or removes staff who asked to join, or makes a new team code.
export async function POST(req: Request) {
  const a = await currentAccount();
  if (!a) return bad('Please log in again.', 401);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return bad('Bad request.'); }
  const r = (await ownedBy(a.id)).find((x) => x.slug === String(b.outlet ?? ''));
  if (!r) return bad('Choose one of your own outlets.', 403);
  const id = String(b.id ?? '');
  if (b.action !== 'newcode' && !/^[0-9a-f-]{36}$/.test(id)) return bad('This request was not found.');
  switch (b.action) {
    case 'approve': {
      const role = String(b.role ?? '') as Role;
      if (!ROLES.includes(role)) return bad('Choose a role.');
      const err = await approve(r, id, role);
      if (err) return bad(err);
      await audit(a.id, 'team.approve', `${r.slug}: ${role}`);
      break;
    }
    case 'reject': await reject(r, id, false); await audit(a.id, 'team.reject', r.slug); break;
    case 'remove': await reject(r, id, true); await audit(a.id, 'team.remove', r.slug); break;
    case 'newcode':
      await one(`update restaurants set team_code = public.gen_team_code() where id = $1`, [r.id]);
      forgetSlug(r.slug); await audit(a.id, 'team.newcode', r.slug); break;
    default: return bad('Unknown action.');
  }
  return NextResponse.json({ ok: true });
}
