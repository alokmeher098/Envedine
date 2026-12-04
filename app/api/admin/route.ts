import { NextResponse } from 'next/server';
import { one, q, tx } from '@/lib/db';
import { audit, currentAccount } from '@/lib/auth';
import { forgetSlug } from '@/lib/restaurant';
import { superUnlocked } from '@/lib/superadmin';

export const runtime = 'nodejs';

// Super-admin actions: approve or reject a UPI payment, extend / suspend / reactivate a restaurant,
// change a lead's status. Only accounts listed in SUPERADMIN_EMAILS can call this.
export async function POST(req: Request) {
  const a = await currentAccount();
  if (!a?.is_superadmin || !(await superUnlocked(a.id))) return NextResponse.json({ error: 'Not allowed.' }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as Record<string, string>;
  const id = String(b.id || '');
  await audit(a.id, 'admin.' + String(b.kind || '') + '.' + String(b.action || ''), id);
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: 'Bad id.' }, { status: 400 });

  if (b.kind === 'payment') {
    if (b.action === 'approve') {
      const out = await tx(async (c) => {
        const p = (await c.query(`select * from payments where id = $1 and status = 'pending' for update`, [id])).rows[0];
        if (!p) return null;
        const r = (await c.query(`select * from restaurants where id = $1 for update`, [p.restaurant_id])).rows[0];
        const step = p.billing === 'yearly' ? "interval '1 year'" : "interval '1 month'";
        // Paid time starts from today, or from the end of the time already paid for (or of the
        // free trial, so paying early never loses trial days).
        await c.query(`update restaurants set plan = $2, billing = $3, status = 'active',
          paid_until = greatest(coalesce(paid_until, trial_ends_at), now()) + ${step} where id = $1`, [r.id, p.plan, p.billing]);
        await c.query(`update payments set status = 'paid', decided_at = now() where id = $1`, [id]);
        return r.slug as string;
      });
      if (!out) return NextResponse.json({ error: 'Payment not found or already decided.' }, { status: 404 });
      forgetSlug(out);
      return NextResponse.json({ ok: true });
    }
    if (b.action === 'reject') {
      await q(`update payments set status = 'rejected', decided_at = now(), note = left($2, 200) where id = $1 and status = 'pending'`, [id, b.note || '']);
      return NextResponse.json({ ok: true });
    }
  }

  if (b.kind === 'restaurant') {
    const r = await one<{ slug: string }>('select slug from restaurants where id = $1', [id]);
    if (!r) return NextResponse.json({ error: 'Restaurant not found.' }, { status: 404 });
    if (b.action === 'suspend') await q(`update restaurants set status = 'suspended' where id = $1`, [id]);
    else if (b.action === 'activate') await q(`update restaurants set status = case when paid_until is null then 'trial' else 'active' end where id = $1`, [id]);
    else if (b.action === 'extend-trial') await q(`update restaurants set trial_ends_at = greatest(trial_ends_at, now()) + interval '7 days' where id = $1`, [id]);
    else return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
    forgetSlug(r.slug);
    return NextResponse.json({ ok: true });
  }

  if (b.kind === 'request' && ['done', 'rejected'].includes(b.action)) {
    await q(`update data_requests set status = $2, response = left($3, 2000), resolved_at = now() where id = $1`, [id, b.action, b.note || (b.action === 'done' ? 'Done' : 'Not possible')]);
    return NextResponse.json({ ok: true });
  }

  if (b.kind === 'lead' && ['new', 'called', 'won', 'lost'].includes(b.action)) {
    await q('update leads set status = $2 where id = $1', [id, b.action]);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}
