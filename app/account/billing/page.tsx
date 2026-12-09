import { redirect } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import BillingClient from '@/components/BillingClient';
import { currentAccount } from '@/lib/auth';
import { q } from '@/lib/db';
import { isExtraOutlet, ownedBy, pickOutlet } from '@/lib/restaurant';
import { access, inr, OUTLET_DISCOUNT, PLANS, type Billing, type PlanId } from '@/lib/plans';
import { site } from '@/lib/site';

export const metadata = { title: 'Plans and payments' };
export const dynamic = 'force-dynamic';

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ o?: string }> }) {
  const me = await currentAccount();
  if (!me) redirect('/login');
  const outlets = await ownedBy(me.id);
  const r = pickOutlet(outlets, (await searchParams).o);
  const extra = r ? isExtraOutlet(outlets, r) : false;
  if (!r) redirect('/account');
  const a = access(r);
  const pays = await q<{ id: string; created_at: Date; plan: PlanId; billing: Billing; amount: string; method: string; reference: string; status: string }>(
    'select id, created_at, plan, billing, amount, method, reference, status from payments where restaurant_id = $1 order by created_at desc limit 24', [r.id]);
  return (
    <>
      <AppHeader name={me.name} superadmin={me.is_superadmin} />
      <main className="wrap app-main">
        <a href={outlets.length > 1 ? `/account?o=${r.slug}` : '/account'} style={{ fontWeight: 600 }}>← Back to account</a>
        <h1 style={{ fontSize: 'clamp(28px, 4vw, 36px)', margin: 0 }}>Plans and payments{outlets.length > 1 ? ` · ${r.name}` : ''}</h1>
        {outlets.length > 1 && (
          <nav className="outlet-tabs" aria-label="Choose outlet">
            {outlets.map((o) => <a key={o.id} href={`/account/billing?o=${o.slug}`} aria-current={o.id === r.id ? 'page' : undefined} className={o.id === r.id ? 'on' : ''}>{o.name}</a>)}
          </nav>
        )}
        {extra && <div className="banner good"><div><b>{OUTLET_DISCOUNT}% multi-outlet discount</b><div className="small">This is not your first outlet, so every plan below is {OUTLET_DISCOUNT}% off.</div></div></div>}
        <BillingClient
          current={{ plan: r.plan, billing: r.billing, state: a.state }}
          restaurant={r.name}
          outlet={r.slug}
          extra={extra}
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
