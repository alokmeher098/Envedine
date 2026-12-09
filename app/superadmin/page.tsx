import { redirect } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import AdminButton from '@/components/AdminButton';
import { currentAccount } from '@/lib/auth';
import { superUnlocked } from '@/lib/superadmin';
import SuperKeyForm from '@/components/SuperKeyForm';
import { q } from '@/lib/db';
import { access, inr, PLANS, price, type RestaurantRow } from '@/lib/plans';

export const metadata = { title: 'Super-admin' };
export const dynamic = 'force-dynamic';

const day = (t: string | Date | number | null) => (t ? new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '–');

export default async function SuperAdmin() {
  const me = await currentAccount();
  if (!me) redirect('/login');
  if (!me.is_superadmin) redirect('/account');
  if (!(await superUnlocked(me.id))) {
    return (
      <>
        <AppHeader name={me.name} />
        <main className="wrap section"><h1 className="h2">Super-admin</h1><SuperKeyForm configured={(process.env.SUPERADMIN_KEY || '').length >= 16} /></main>
      </>
    );
  }
  const rs = await q<RestaurantRow & { owner_name: string; owner_email: string; owner_phone: string }>(
    `select r.*, a.name as owner_name, a.email as owner_email, a.phone as owner_phone from restaurants r join accounts a on a.id = r.owner_id where r.deleted_at is null order by r.created_at desc`);
  const pending = await q<{ id: string; created_at: Date; plan: keyof typeof PLANS; billing: string; amount: string; reference: string; name: string; slug: string }>(
    `select p.id, p.created_at, p.plan, p.billing, p.amount, p.reference, r.name, r.slug from payments p join restaurants r on r.id = p.restaurant_id where p.status = 'pending' order by p.created_at`);
  const leads = await q<{ id: string; name: string; phone: string; restaurant: string; city: string; message: string; status: string; created_at: Date }>(
    `select * from leads order by (status = 'new') desc, created_at desc limit 100`);
  const dreq = await q<{ id: string; kind: string; details: string; email: string; created_at: Date }>(
    `select id, kind, details, email, created_at from data_requests where status = 'open' order by created_at`);
  const rows = rs.map((r) => ({ ...r, acc: access(r) }));
  const paying = rows.filter((r) => r.acc.state === 'active');
  // An owner's first outlet pays full price; their other outlets get the multi-outlet discount.
  const firstOf: Record<string, { id: string; t: number }> = {};
  rows.forEach((r) => { const t = new Date(r.created_at).getTime(), f = firstOf[r.owner_id]; if (!f || t < f.t) firstOf[r.owner_id] = { id: r.id, t }; });
  const mrr = paying.reduce((s, r) => { const x = firstOf[r.owner_id]?.id !== r.id; return s + (r.billing === 'yearly' ? price(r.plan, 'yearly', x) / 12 : price(r.plan, 'monthly', x)); }, 0);
  return (
    <>
      <AppHeader name={me.name} />
      <main className="wrap app-main">
        <h1 style={{ fontSize: 30, margin: 0 }}>Super-admin</h1>
        <div className="cards">
          <div className="card"><b style={{ fontSize: 28, fontFamily: 'var(--display)' }}>{paying.length}</b><div className="muted small">Paying restaurants</div></div>
          <div className="card"><b style={{ fontSize: 28, fontFamily: 'var(--display)' }}>{rows.filter((r) => r.acc.state === 'trial').length}</b><div className="muted small">On free trial</div></div>
          <div className="card"><b style={{ fontSize: 28, fontFamily: 'var(--display)' }}>{inr(mrr)}</b><div className="muted small">Monthly revenue</div></div>
          <div className="card"><b style={{ fontSize: 28, fontFamily: 'var(--display)', color: 'var(--bad)' }}>{rows.filter((r) => r.acc.state === 'grace' || r.acc.state === 'expired').length}</b><div className="muted small">Payment due or paused</div></div>
        </div>

        <section className="card" style={{ borderColor: pending.length ? '#cdeb6e' : undefined }}>
          <h2 style={{ fontSize: 20, margin: '0 0 10px' }}>UPI payments to approve ({pending.length})</h2>
          {pending.length ? pending.map((p) => (
            <div key={p.id} className="todo" style={{ flexWrap: 'wrap' }}>
              <span style={{ flex: 1, minWidth: 240 }}><b>{p.name}</b> · {PLANS[p.plan].name} {p.billing} · {inr(Number(p.amount))} · UTR <b>{p.reference}</b> · {day(p.created_at)}</span>
              <AdminButton body={{ kind: 'payment', action: 'approve', id: p.id }} className="btn btn-sm" style={{ background: 'var(--ok)', color: '#fff' }}>Approve</AdminButton>
              <AdminButton body={{ kind: 'payment', action: 'reject', id: p.id }} className="btn btn-line btn-sm" confirm="Reject this payment?">Reject</AdminButton>
            </div>
          )) : <p className="muted" style={{ margin: 0 }}>Nothing to approve. Check your bank for the UTR before approving.</p>}
        </section>

        <section className="card" style={{ borderColor: dreq.length ? '#f0d49a' : undefined }}>
          <h2 style={{ fontSize: 20, margin: '0 0 4px' }}>Privacy requests and complaints ({dreq.length})</h2>
          <p className="muted small" style={{ marginTop: 0 }}>DPDP Act: reply to each one within 30 days, by email, then mark it done with a short note.</p>
          {dreq.length ? dreq.map((r) => {
            const age = Math.floor((Date.now() - new Date(r.created_at).getTime()) / 864e5);
            return (
              <div key={r.id} className="todo" style={{ flexWrap: 'wrap' }}>
                <span style={{ flex: 1, minWidth: 240 }}><b>{r.kind}</b> · {r.email} · {age} day{age === 1 ? '' : 's'} old{age >= 20 ? ' ⚠' : ''}<div className="muted small">“{r.details}”</div></span>
                <AdminButton body={{ kind: 'request', action: 'done', id: r.id }} className="btn btn-dark btn-sm" prompt="Short note of what you did (the user sees it):">Mark done</AdminButton>
                <AdminButton body={{ kind: 'request', action: 'rejected', id: r.id }} className="btn btn-line btn-sm" prompt="Reason (the user sees it):">Reject</AdminButton>
              </div>
            );
          }) : <p className="muted" style={{ margin: 0 }}>No open requests.</p>}
        </section>

        <section className="card">
          <h2 style={{ fontSize: 20, margin: '0 0 10px' }}>Restaurants ({rows.length})</h2>
          <div className="table-box">
            <table className="t">
              <thead><tr><th>Restaurant</th><th>Owner</th><th>Plan</th><th>Status</th><th>Until</th><th>Joined</th><th></th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td><b>{r.name}</b><div className="muted" style={{ fontSize: 12 }}>{r.city} · <a href={`/r/${r.slug}/menu.html?t=1`} target="_blank">/r/{r.slug}</a></div></td>
                    <td>{r.owner_name}<div className="muted" style={{ fontSize: 12 }}>{r.owner_phone} · {r.owner_email}</div></td>
                    <td>{r.acc.state === 'trial' ? 'Trial' : PLANS[r.plan].name + ' · ' + r.billing}</td>
                    <td><span className={'tag ' + r.acc.state}>{r.acc.state === 'grace' ? 'Payment due' : r.acc.state}</span></td>
                    <td>{day(r.acc.until)}</td>
                    <td>{day(r.created_at)}</td>
                    <td style={{ display: 'flex', gap: 6 }}>
                      <AdminButton body={{ kind: 'restaurant', action: 'extend-trial', id: r.id }} className="btn btn-line btn-sm">+7 days trial</AdminButton>
                      {r.status === 'suspended'
                        ? <AdminButton body={{ kind: 'restaurant', action: 'activate', id: r.id }} className="btn btn-line btn-sm">Switch on</AdminButton>
                        : <AdminButton body={{ kind: 'restaurant', action: 'suspend', id: r.id }} className="btn btn-line btn-sm" confirm={`Switch off ${r.name}? Their menu stops working.`}>Switch off</AdminButton>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <h2 style={{ fontSize: 20, margin: '0 0 10px' }}>Leads from the website</h2>
          {leads.length ? leads.map((l) => (
            <div key={l.id} className="todo" style={{ flexWrap: 'wrap' }}>
              <span style={{ flex: 1, minWidth: 240 }}><b>{l.name}</b> · <a href={`tel:${l.phone}`}>{l.phone}</a>{l.restaurant ? ' · ' + l.restaurant : ''}{l.city ? ', ' + l.city : ''}{l.message ? <div className="muted small">“{l.message}”</div> : null}</span>
              <span className="muted small">{day(l.created_at)}</span>
              <span className={'tag ' + (l.status === 'new' ? 'pending' : l.status === 'won' ? 'paid' : l.status === 'lost' ? 'rejected' : 'trial')}>{l.status}</span>
              {l.status === 'new' && <AdminButton body={{ kind: 'lead', action: 'called', id: l.id }} className="btn btn-dark btn-sm">Mark called</AdminButton>}
              {l.status === 'called' && <><AdminButton body={{ kind: 'lead', action: 'won', id: l.id }} className="btn btn-line btn-sm">Won</AdminButton><AdminButton body={{ kind: 'lead', action: 'lost', id: l.id }} className="btn btn-line btn-sm">Lost</AdminButton></>}
            </div>
          )) : <p className="muted" style={{ margin: 0 }}>No leads yet.</p>}
        </section>
      </main>
    </>
  );
}
