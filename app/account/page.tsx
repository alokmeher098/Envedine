import { redirect } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import { Check } from '@/components/Logo';
import { currentAccount } from '@/lib/auth';
import { one } from '@/lib/db';
import { ownedBy } from '@/lib/restaurant';
import { access, inr, PLANS, price } from '@/lib/plans';
import { site } from '@/lib/site';

export const metadata = { title: 'Your account' };
export const dynamic = 'force-dynamic';

const day = (t: number | null) => (t ? new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '–');

export default async function AccountPage() {
  const me = await currentAccount();
  if (!me) redirect('/login');
  const r = (await ownedBy(me.id))[0];
  if (!r) {
    return (<><AppHeader name={me.name} superadmin={me.is_superadmin} /><main className="wrap app-main"><h1>No restaurant yet</h1><p className="muted">This account has no restaurant. {me.is_superadmin && <a href="/superadmin">Open super-admin</a>}</p></main></>);
  }
  const a = access(r);
  const s = `"${r.schema_name}"`;
  const st = await one<{ sales: string; orders: string; unpaid: string; low: string; items: string; team: string; upi: string }>(
    `with d as (select (date_trunc('day', now() at time zone tz)) at time zone tz as t0 from ${s}.qm_settings where id = 1)
     select (select coalesce(sum(total), 0) from ${s}.qm_bills, d where status = 'paid' and created_at >= d.t0) as sales,
            (select count(*) from ${s}.qm_orders, d where created_at >= d.t0 and status <> 'rejected') as orders,
            (select count(*) from ${s}.qm_bills where status = 'unpaid') as unpaid,
            (select count(*) from ${s}.qm_stock where qty <= low_at) as low,
            (select count(*) from ${s}.qm_items) as items,
            (select count(*) from ${s}.qm_members) as team,
            (select upi_id from ${s}.qm_settings where id = 1) as upi`,
  );
  const base = `/r/${r.slug}`;
  const pending = await one<{ amount: string }>(`select amount from payments where restaurant_id = $1 and status = 'pending'`, [r.id]);
  const banner =
    a.state === 'trial' ? { cls: 'trial', title: `Free trial: ${a.daysLeft} day${a.daysLeft === 1 ? '' : 's'} left`, text: `Your trial ends on ${day(a.until)}. Choose a plan to keep your menu and orders running.` }
    : a.state === 'grace' ? { cls: 'warn', title: 'Your plan has ended', text: `Pay by ${day(a.until)} or your menu and staff screens will pause. Your data stays safe.` }
    : a.state === 'expired' ? { cls: 'bad', title: 'Your menu is paused', text: 'Choose a plan to switch everything back on. All your data is safe.' }
    : a.state === 'suspended' || a.state === 'cancelled' ? { cls: 'bad', title: 'Account switched off', text: 'Please contact us to switch it back on.' }
    : a.daysLeft <= 5 ? { cls: 'warn', title: `Your plan renews in ${a.daysLeft} day${a.daysLeft === 1 ? '' : 's'}`, text: `Paid until ${day(a.until)}.` }
    : null;
  const screens = [
    ['Admin', 'Bills, menu, stock, staff, reports', `${base}/admin.html`, 'M4 19V5M4 19h16M8 15l4-4 3 3 5-6'],
    ['Kitchen', 'For the chef’s phone or tablet', `${base}/kitchen.html`, 'M6 13h12M6 13a6 6 0 0 1 12 0M4 17h16M12 4v3'],
    ['Waiter', a.plan === 'starter' ? 'Growth plan' : 'Take orders at the table', `${base}/waiter.html`, 'M7 3h10v18H7zM11 18h2'],
    ['QR codes', 'Print one for every table', `${base}/admin.html#qr`, 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2M18 14h2v2M14 18h2v2h4'],
  ];
  const todo: [string, boolean, string][] = [
    ['Create your account', true, ''],
    ['Add restaurant details, GSTIN and your UPI ID', !!st?.upi, `${base}/admin.html#settings`],
    ['Add your menu with photos', Number(st?.items) > 0, `${base}/admin.html#menu`],
    ['Add your team and choose what each person can open', Number(st?.team) > 0, `${base}/admin.html#team`],
    ['Print QR codes and place them on the tables', false, `${base}/admin.html#qr`],
  ];
  return (
    <>
      <AppHeader name={me.name} superadmin={me.is_superadmin} />
      <main className="wrap app-main">
        {pending && <div className="banner good"><div><b>Payment received, checking it now</b><div className="small">We are confirming your UPI payment of {inr(Number(pending.amount))}. Your plan updates as soon as it is approved.</div></div></div>}
        {banner && (
          <div className={'banner ' + banner.cls}>
            <div><b>{banner.title}</b><div className="small">{banner.text}</div></div>
            {a.state !== 'suspended' && a.state !== 'cancelled' && <a href="/account/billing" className="btn btn-lime btn-sm">{a.state === 'active' ? 'Renew' : 'Choose a plan'}</a>}
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <p className="muted small" style={{ margin: '0 0 4px' }}>Your restaurant</p>
            <h1 style={{ fontSize: 'clamp(28px, 4vw, 36px)', margin: 0 }}>{r.name}</h1>
            <p className="muted" style={{ margin: '4px 0 0' }}>{r.city ? r.city + ' · ' : ''}Guest menu: <a href={`${base}/menu.html?t=1`} target="_blank">{site.url.replace(/^https?:\/\//, '')}{base}</a></p>
          </div>
          <a href={`${base}/admin.html`} className="btn btn-dark">Open admin panel ↗</a>
        </div>
        <div className="cards">
          <div className="card"><b style={{ fontSize: 26, fontFamily: 'var(--display)' }}>{inr(Number(st?.sales || 0))}</b><div className="muted small">Sales today</div></div>
          <div className="card"><b style={{ fontSize: 26, fontFamily: 'var(--display)' }}>{st?.orders || 0}</b><div className="muted small">Orders today</div></div>
          <div className="card"><b style={{ fontSize: 26, fontFamily: 'var(--display)' }}>{st?.unpaid || 0}</b><div className="muted small">Bills waiting for payment</div></div>
          <div className="card"><b style={{ fontSize: 26, fontFamily: 'var(--display)', color: Number(st?.low) ? 'var(--bad)' : undefined }}>{st?.low || 0}</b><div className="muted small">Stock items running low</div></div>
        </div>
        <h2 style={{ fontSize: 22, margin: '12px 0 0' }}>Open a screen</h2>
        <div className="cards">
          {screens.map(([t, d, href, icon]) => (
            <a key={t} href={href} target="_blank" className="card card-link">
              <span className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--olive-2)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon} /></svg></span>
              <b style={{ fontSize: 17 }}>{t}</b><span className="muted small">{d}</span>
            </a>
          ))}
        </div>
        <div className="row2">
          <section className="card">
            <h2 style={{ fontSize: 20, margin: '0 0 10px' }}>Get started</h2>
            {todo.map(([t, done, href]) => (
              <div key={t} className="todo">
                <span className={'dot' + (done ? ' done' : '')}>{done && <Check color="#fff" size={14} />}</span>
                <span style={{ flex: 1 }}>{href && !done ? <a href={href} target="_blank">{t}</a> : t}</span>
              </div>
            ))}
            <p className="muted small" style={{ marginBottom: 0 }}>On this device you are signed in as the owner, so the admin, kitchen and waiter screens open without a PIN. Staff use the PINs you set in Admin → Settings.</p>
          </section>
          <section className="card">
            <h2 style={{ fontSize: 20, margin: '0 0 10px' }}>Subscription</h2>
            <div className="kv"><span>Plan</span><b>{a.state === 'trial' ? 'Growth (free trial)' : PLANS[r.plan].name}</b></div>
            <div className="kv"><span>Price</span><b>{inr(price(r.plan, r.billing))} / {r.billing === 'yearly' ? 'year' : 'month'}</b></div>
            <div className="kv"><span>Status</span><b><span className={'tag ' + a.state}>{a.state === 'grace' ? 'Payment due' : a.state[0].toUpperCase() + a.state.slice(1)}</span></b></div>
            <div className="kv" style={{ marginBottom: 12 }}><span>{a.state === 'trial' ? 'Trial ends' : a.state === 'active' ? 'Paid until' : 'Pay by'}</span><b>{day(a.until)}</b></div>
            <a href="/account/billing" className="btn btn-dark btn-block">Plans and payments</a>
          </section>
        </div>
      </main>
    </>
  );
}
