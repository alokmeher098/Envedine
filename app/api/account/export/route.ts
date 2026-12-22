import { NextResponse } from 'next/server';
import { pool, q } from '@/lib/db';
import { audit, currentAccount, rateLimit } from '@/lib/auth';
import { ownedBy } from '@/lib/restaurant';

export const runtime = 'nodejs';

const TABLES = ['qm_items', 'qm_orders', 'qm_bills', 'qm_feedback', 'qm_expenses', 'qm_staff', 'qm_attendance', 'qm_stock', 'qm_stock_log'];

// DPDP right of access: everything we hold about the owner and their restaurant, as one JSON file.
export async function GET() {
  const a = await currentAccount();
  if (!a) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });
  if (!(await rateLimit('export:' + a.id, 5, 3600))) return NextResponse.json({ error: 'Please try again in an hour.' }, { status: 429 });
  const account = (await q(`select id, email, name, phone, created_at, consent_at, privacy_version, marketing_consent from accounts where id = $1`, [a.id]))[0];
  const restaurants = await ownedBy(a.id);
  const out: Record<string, unknown> = {
    exported_at: new Date().toISOString(),
    account,
    restaurants: [] as unknown[],
    payments: await q(`select p.created_at, p.plan, p.billing, p.amount, p.method, p.reference, p.status from payments p join restaurants r on r.id = p.restaurant_id where r.owner_id = $1 order by p.created_at`, [a.id]),
    privacy_requests: await q(`select kind, details, status, response, created_at, resolved_at from data_requests where account_id = $1 order by created_at`, [a.id]),
    security_log: await q(`select at, action, ip from audit_log where account_id = $1 order by at desc limit 500`, [a.id]),
  };
  for (const r of restaurants) {
    const s = `"${r.schema_name}"`;
    const data: Record<string, unknown> = {
      settings: (await pool.query(`select to_jsonb(x) - 'kitchen_pin_hash' - 'admin_pin_hash' - 'manager_pin_hash' - 'cashier_pin_hash' - 'waiter_pin_hash' - 'pin_secret' as s from ${s}.qm_settings x`)).rows[0]?.s,
    };
    for (const t of TABLES) data[t.replace('qm_', '')] = (await pool.query(`select * from ${s}.${t}`)).rows;
    (out.restaurants as unknown[]).push({ name: r.name, city: r.city, slug: r.slug, plan: r.plan, status: r.status, created_at: r.created_at, data });
  }
  await audit(a.id, 'data.export');
  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="envedine-my-data-${new Date().toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
