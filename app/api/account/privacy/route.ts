import { NextResponse } from 'next/server';
import { q, tx } from '@/lib/db';
import { audit, checkPassword, currentAccount, endSession, rateLimit } from '@/lib/auth';
import { forgetSlug } from '@/lib/restaurant';
import { isSchemaName } from '@/lib/tenant';

export const runtime = 'nodejs';

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

// DPDP rights for the owner: correct details, withdraw optional consent, raise a request or
// grievance, and erase the account with all restaurant data.
export async function POST(req: Request) {
  const a = await currentAccount();
  if (!a) return bad('Please log in again.', 401);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const s = (k: string, max: number) => String(b[k] ?? '').trim().slice(0, max);

  if (b.action === 'update') {
    const name = s('name', 80), phone = s('phone', 20);
    if (!name) return bad('Please enter your name.');
    if (!/^[+\d][\d\s-]{7,18}$/.test(phone)) return bad('Please enter a valid mobile number.');
    // SMS sign-in codes go to this number: someone using a stolen login must not be able to point them at their own phone.
    const cur = (await q<{ twofa_method: string; phone: string }>('select twofa_method, phone from accounts where id = $1', [a.id]))[0];
    if (cur?.twofa_method === 'sms' && cur.phone !== phone) return bad('Your sign-in codes go to your current number. Turn off two-step sign-in on the Security page first, then change the number.');
    await q('update accounts set name = $2, phone = $3 where id = $1', [a.id, name, phone]);
    await audit(a.id, 'data.correct');
    return NextResponse.json({ ok: true, message: 'Your details are updated.' });
  }

  if (b.action === 'marketing') {
    const on = b.on === true;
    await q('update accounts set marketing_consent = $2 where id = $1', [a.id, on]);
    await audit(a.id, on ? 'consent.marketing.give' : 'consent.marketing.withdraw');
    return NextResponse.json({ ok: true, message: on ? 'You will get tips and offers.' : 'Done. We will not send you tips or offers.' });
  }

  if (b.action === 'request') {
    const kind = s('kind', 20), details = s('details', 2000);
    if (!['access', 'correction', 'erasure', 'grievance', 'nominate', 'withdraw'].includes(kind)) return bad('Please choose what you need.');
    if (!details) return bad('Please tell us a little more.');
    if (!(await rateLimit('dpr:' + a.id, 10, 86400))) return bad('Too many requests today. Please try tomorrow.', 429);
    await q('insert into data_requests (account_id, email, kind, details) values ($1, $2, $3, $4)', [a.id, a.email, kind, details]);
    await audit(a.id, 'data.request.' + kind);
    return NextResponse.json({ ok: true, message: 'Received. Our Grievance Officer will reply by email.' });
  }

  if (b.action === 'delete') {
    if (s('confirm', 10) !== 'DELETE') return bad('Type DELETE to confirm.');
    if (!(await rateLimit('del:' + a.id, 5, 3600))) return bad('Too many tries. Please wait an hour.', 429);
    const row = (await q<{ password_hash: string }>('select password_hash from accounts where id = $1', [a.id]))[0];
    if (!row || !(await checkPassword(String(b.password ?? ''), row.password_hash))) return bad('Wrong password.');
    const slugs = await tx(async (c) => {
      const rs = (await c.query(`select id, slug, schema_name from restaurants where owner_id = $1 and deleted_at is null for update`, [a.id])).rows;
      for (const r of rs) {
        if (isSchemaName(r.schema_name)) await c.query(`drop schema if exists "${r.schema_name}" cascade`);
        await c.query(`update restaurants set status = 'cancelled', deleted_at = now() where id = $1`, [r.id]);
      }
      // Keep the account row only as an anonymous stub, so payment records stay valid for tax law.
      await c.query(`update accounts set email = 'deleted+' || id || '@deleted.invalid', name = 'Deleted user', phone = '',
        password_hash = '!', marketing_consent = false, is_superadmin = false where id = $1`, [a.id]);
      await c.query(`delete from sessions where account_id = $1`, [a.id]);
      await c.query(`insert into data_requests (account_id, kind, details, status, response, resolved_at) values ($1, 'erasure', 'Self-service deletion', 'done', 'Account and restaurant data erased', now())`, [a.id]);
      return rs.map((r) => r.slug as string);
    });
    slugs.forEach(forgetSlug);
    await audit(a.id, 'data.erase', `${slugs.length} restaurant(s)`);
    await endSession();
    return NextResponse.json({ ok: true, redirect: '/' });
  }

  return bad('Unknown action.');
}
