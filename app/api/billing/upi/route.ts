import { NextResponse } from 'next/server';
import { one, q } from '@/lib/db';
import { currentAccount, rateLimit } from '@/lib/auth';
import { isExtraOutlet, ownedBy } from '@/lib/restaurant';
import { PLANS, price, type Billing, type PlanId } from '@/lib/plans';

export const runtime = 'nodejs';

// The owner paid by UPI QR and sends the UTR number. You approve it in the super-admin page.
export async function POST(req: Request) {
  const a = await currentAccount();
  if (!a) return NextResponse.json({ error: 'Please log in again.' }, { status: 401 });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ error: 'Please fill in the form.' }, { status: 400 }); }
  const plan = String(b.plan) as PlanId, billing = String(b.billing) as Billing;
  const utr = String(b.utr ?? '').replace(/\s+/g, '').toUpperCase();
  if (!Object.hasOwn(PLANS, plan) || !['monthly', 'yearly'].includes(billing)) return NextResponse.json({ error: 'Please choose a plan.' }, { status: 400 });
  if (!/^[0-9A-Z]{10,22}$/.test(utr)) return NextResponse.json({ error: 'Please enter the 12-digit UTR / reference number from your UPI app.' }, { status: 400 });
  if (!(await rateLimit('upi:' + a.id, 10, 3600))) return NextResponse.json({ error: 'Too many tries. Please try again later.' }, { status: 429 });
  const mine = await ownedBy(a.id);
  const r = b.outlet ? mine.find((x) => x.slug === String(b.outlet)) : mine[0];
  if (!r) return NextResponse.json({ error: 'No restaurant found on your account.' }, { status: 404 });
  const pending = await one('select 1 from payments where restaurant_id = $1 and status = $2', [r.id, 'pending']);
  if (pending) return NextResponse.json({ error: 'We are already checking your last payment. Please wait for it to be approved.' }, { status: 409 });
  try {
    await q(`insert into payments (restaurant_id, plan, billing, amount, method, reference) values ($1, $2, $3, $4, 'upi', $5)`,
      [r.id, plan, billing, price(plan, billing, isExtraOutlet(mine, r)), utr]);
  } catch (e) {
    if ((e as { code?: string }).code === '23505') return NextResponse.json({ error: 'This UTR number was already used.' }, { status: 409 });
    throw e;
  }
  return NextResponse.json({ ok: true });
}
