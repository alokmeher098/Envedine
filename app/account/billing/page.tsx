import { redirect } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import BillingClient from '@/components/BillingClient';
import { currentAccount } from '@/lib/auth';
import { q } from '@/lib/db';
import { ownedBy } from '@/lib/restaurant';
import { access, inr, PLANS, type Billing, type PlanId } from '@/lib/plans';
import { site } from '@/lib/site';

export const metadata = { title: 'Plans and payments' };
export const dynamic = 'force-dynamic';

export default async function BillingPage() {
  const me = await currentAccount();
  if (!me) redirect('/login');
  const r = (await ownedBy(me.id))[0];
  if (!r) redirect('/account');
  const a = access(r);
  const pays = await q<{ id: string; created_at: Date; plan: PlanId; billing: Billing; amount: string; method: string; reference: string; status: string }>(
    'select id, created_at, plan, billing, amount, method, reference, status from payments where restaurant_id = $1 order by created_at desc limit 24', [r.id]);
  return (
    <>
      <AppHeader name={me.name} superadmin={me.is_superadmin} />
      <main className="wrap app-main">
        <a href="/account" style={{ fontWeight: 600 }}>← Back to account</a>
        <h1 style={{ fontSize: 'clamp(28px, 4vw, 36px)', margin: 0 }}>Plans and payments</h1>
        <BillingClient
          current={{ plan: r.plan, billing: r.billing, state: a.state }}
          restaurant={r.name}
          upiId={site.upiId}
          upiName={site.upiName}
          hasPending={pays.some((p) => p.status === 'pending')}
        />
        <section className="card">
          <h2 style={{ fontSize: 20, margin: '0 0 10px' }}>Payment history</h2>
          <div className="table-box">
            <table className="t">
              <thead><tr><th>Date</th><th>Plan</th><th>Method</th><th>Reference</th><th>Status</th><th className="r">Amount</th></tr></thead>
              <tbody>
                {pays.length ? pays.map((p) => (
                  <tr key={p.id}>
                    <td>{new Date(p.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td>{PLANS[p.plan].name} · {p.billing}</td><td>{p.method.toUpperCase()}</td><td>{p.reference}</td>
                    <td><span className={'tag ' + p.status}>{p.status === 'pending' ? 'Checking' : p.status[0].toUpperCase() + p.status.slice(1)}</span></td>
                    <td className="r">{inr(Number(p.amount))}</td>
                  </tr>
                )) : <tr><td colSpan={6} className="muted">No payments yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}
