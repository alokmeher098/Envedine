import { redirect } from 'next/navigation';
import ScreenPreview from '@/components/ScreenPreview';
import AppHeader from '@/components/AppHeader';
import { Check } from '@/components/Logo';
import { currentAccount } from '@/lib/auth';
import { one } from '@/lib/db';
import { isExtraOutlet, ownedBy, pickOutlet } from '@/lib/restaurant';
import { outletStats } from '@/lib/outlets';
import { access, inr, OUTLET_DISCOUNT, PLANS, price, TEAM } from '@/lib/plans';
import { membershipsOf, rolesFor, teamOf } from '@/lib/team';
import StaffHome from '@/components/StaffHome';
import TeamClient from '@/components/TeamClient';
import { site } from '@/lib/site';

export const metadata = { title: 'Your account' };
export const dynamic = 'force-dynamic';

const day = (t: number | null) => (t ? new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '–');

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ o?: string }> }) {
  const me = await currentAccount();
  if (!me) redirect('/login');
  const outlets = await ownedBy(me.id);
  const r = pickOutlet(outlets, (await searchParams).o);
  if (!r) {
    return (<><AppHeader name={me.name} superadmin={me.is_superadmin} /><main className="wrap app-main"><StaffHome list={await membershipsOf(me.id)} />{me.is_superadmin && <p><a href="/superadmin">Open super-admin</a></p>}</main></>);
  }
  const a = access(r);
  const all = await Promise.all(outlets.map(async (o) => ({ o, st: await outletStats(o.schema_name).catch(() => null), a: access(o) })));
  const st = all.find((x) => x.o.id === r.id)?.st;
  const multi = outlets.length > 1, extra = isExtraOutlet(outlets, r);
  const tot = all.reduce((t, x) => ({ sales: t.sales + (x.st?.sales || 0), orders: t.orders + (x.st?.orders || 0), unpaid: t.unpaid + (x.st?.unpaid || 0), low: t.low + (x.st?.low || 0) }), { sales: 0, orders: 0, unpaid: 0, low: 0 });
  const q = multi ? `?o=${r.slug}` : '';

  const base = `/r/${r.slug}`;
  const pending = await one<{ amount: string }>(`select amount from payments where restaurant_id = $1 and status = 'pending'`, [r.id]);
  const banner =
    a.state === 'trial' ? { cls: 'trial', title: `Free trial: ${a.daysLeft} day${a.daysLeft === 1 ? '' : 's'} left`, text: `Your trial ends on ${day(a.until)}. Choose a plan to keep your menu and orders running.` }
    : a.state === 'grace' ? { cls: 'warn', title: 'Your plan has ended', text: `Pay by ${day(a.until)} or your menu and staff screens will pause. Your data stays safe.` }
    : a.state === 'expired' ? { cls: 'bad', title: 'Your menu is paused', text: 'Choose a plan to switch everything back on. All your data is safe.' }
    : a.state === 'suspended' || a.state === 'cancelled' ? { cls: 'bad', title: 'Account switched off', text: 'Please contact us to switch it back on.' }
    : a.daysLeft <= 5 ? { cls: 'warn', title: `Your plan renews in ${a.daysLeft} day${a.daysLeft === 1 ? '' : 's'}`, text: `Paid until ${day(a.until)}.` }
    : null;
  const cart = a.plan === 'cart';
  const screens: [string, string, string, 'admin' | 'kitchen' | 'waiter' | 'manager' | 'cashier' | 'qr'][] = cart ? [
    ['Owner panel', 'Token orders, mark paid, menu and today’s sales', `${base}/admin.html`, 'admin'],
    ['Kitchen', 'On the same phone or a helper’s phone', `${base}/kitchen.html`, 'kitchen'],
    ['Cart QR code', 'One QR for your cart. Guests scan it to order', `${base}/admin.html#qr`, 'qr'],
  ] : [
    ['Admin', 'Bills, menu, stock, staff, reports', `${base}/admin.html`, 'admin'],
    ['Kitchen', 'For the chef’s phone or tablet', `${base}/kitchen.html`, 'kitchen'],
    ['Waiter', a.plan === 'starter' ? 'Growth plan' : 'Take orders at the table', `${base}/waiter.html`, 'waiter'],
    ['Manager', 'Live orders, tables, menu and stock', `${base}/admin.html?as=manager`, 'manager'],
    ['Cashier', a.plan === 'starter' ? 'Growth plan' : 'Bills, payments and POS', `${base}/admin.html?as=cashier`, 'cashier'],
    ['QR codes', 'Print one for every table', `${base}/admin.html#qr`, 'qr'],
  ];
  const todo: [string, boolean, string][] = [
    ['Create your account', true, ''],
    ['Add restaurant details, GSTIN and your UPI ID', !!st?.upi, `${base}/admin.html#settings`],
    ['Add your menu with photos', Number(st?.items) > 0, `${base}/admin.html#menu`],
    ['Add your team and choose what each person can open', Number(st?.team) > 0, `${base}/admin.html#team`],
    ['Print QR codes and place them on the tables', false, `${base}/admin.html#qr`],
  ];
  if (cart) { todo[1][0] = 'Add your cart details and UPI ID'; todo[3][0] = 'Optional: add a helper with the kitchen screen'; todo[4][0] = 'Print your cart QR and stick it on the cart'; }
  return (
    <>
      <AppHeader name={me.name} superadmin={me.is_superadmin} />
      <main className="wrap app-main">
        {multi ? (
          <section className="card outlets">
            <div className="outlets-head">
              <div><h2 style={{ fontSize: 22, margin: 0 }}>All outlets · today</h2><p className="muted small" style={{ margin: '2px 0 0' }}>{outlets.length} outlets on this account</p></div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><a href="/account/reports" className="btn btn-line btn-sm">Combined report</a><a href="/account/outlets/new" className="btn btn-lime btn-sm">+ Add outlet</a></div>
            </div>
            <div className="table-box">
              <table className="t">
                <thead><tr><th>Outlet</th><th className="r">Sales today</th><th className="r">Orders</th><th className="r">Unpaid bills</th><th className="r">Low stock</th><th className="r">Rating (30 days)</th><th>Plan</th><th><span className="sr">Open</span></th></tr></thead>
                <tbody>
                  {all.map(({ o, st: x, a: oa }) => (
                    <tr key={o.id} className={o.id === r.id ? 'on' : ''}>
                      <th scope="row"><a href={`/account?o=${o.slug}`}>{o.name}</a>{o.city ? <div className="muted small">{o.city}</div> : null}</th>
                      <td className="r"><b>{inr(x?.sales || 0)}</b></td>
                      <td className="r">{x?.orders ?? '–'}</td>
                      <td className="r">{x?.unpaid ? <b style={{ color: 'var(--bad)' }}>{x.unpaid}</b> : 0}</td>
                      <td className="r">{x?.low ? <b style={{ color: 'var(--bad)' }}>{x.low}</b> : 0}</td>
                      <td className="r">{x?.rating != null ? `${x.rating} ★ · ${x.reviews}` : '–'}</td>
                      <td><span className={'tag ' + oa.state}>{oa.state === 'trial' ? 'Trial' : oa.state === 'grace' ? 'Payment due' : oa.state === 'active' ? PLANS[o.plan].name : oa.state[0].toUpperCase() + oa.state.slice(1)}</span></td>
                      <td className="r"><a href={`/r/${o.slug}/admin.html`} target="_blank" className="btn btn-line btn-sm">Admin ↗</a></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><th scope="row">Total</th><td className="r"><b>{inr(tot.sales)}</b></td><td className="r"><b>{tot.orders}</b></td><td className="r"><b>{tot.unpaid}</b></td><td className="r"><b>{tot.low}</b></td><td colSpan={3}></td></tr></tfoot>
              </table>
            </div>
          </section>
        ) : null}
        {pending && <div className="banner good"><div><b>Payment received, checking it now</b><div className="small">We are confirming your UPI payment of {inr(Number(pending.amount))}. Your plan updates as soon as it is approved.</div></div></div>}
        {banner && (
          <div className={'banner ' + banner.cls}>
            <div><b>{banner.title}</b><div className="small">{banner.text}</div></div>
            {a.state !== 'suspended' && a.state !== 'cancelled' && <a href={`/account/billing${q}`} className="btn btn-lime btn-sm">{a.state === 'active' ? 'Renew' : 'Choose a plan'}</a>}
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <p className="muted small" style={{ margin: '0 0 4px' }}>{multi ? 'Outlet details' : 'Your restaurant'}</p>
            <h1 style={{ fontSize: 'clamp(28px, 4vw, 36px)', margin: 0 }}>{r.name}</h1>
            <p className="muted" style={{ margin: '4px 0 0' }}>{r.city ? r.city + ' · ' : ''}Guest menu: <a href={`${base}/menu.html?t=1`} target="_blank">{site.url.replace(/^https?:\/\//, '')}{base}</a></p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {!multi && <a href="/account/outlets/new" className="btn btn-line">+ Add outlet</a>}
            <a href={`${base}/admin.html`} className="btn btn-dark">Open admin panel ↗</a>
          </div>
        </div>
        {multi && (
          <nav className="outlet-tabs" aria-label="Choose outlet">
            {outlets.map((o) => <a key={o.id} href={`/account?o=${o.slug}`} aria-current={o.id === r.id ? 'page' : undefined} className={o.id === r.id ? 'on' : ''}>{o.name}</a>)}
          </nav>
        )}
        <div className="cards">
          <div className="card"><b style={{ fontSize: 26, fontFamily: 'var(--display)' }}>{inr(Number(st?.sales || 0))}</b><div className="muted small">Sales today</div></div>
          <div className="card"><b style={{ fontSize: 26, fontFamily: 'var(--display)' }}>{st?.orders || 0}</b><div className="muted small">Orders today</div></div>
          <div className="card"><b style={{ fontSize: 26, fontFamily: 'var(--display)' }}>{st?.unpaid || 0}</b><div className="muted small">Bills waiting for payment</div></div>
          <div className="card"><b style={{ fontSize: 26, fontFamily: 'var(--display)', color: Number(st?.low) ? 'var(--bad)' : undefined }}>{st?.low || 0}</b><div className="muted small">Stock items running low</div></div>
        </div>
        <h2 style={{ fontSize: 22, margin: '12px 0 0' }}>Open a screen</h2>
        <p className="muted small" style={{ margin: '-4px 0 0' }}>Staff with their own login open their screen from their account. On a shared phone or tablet they can use <b>{site.url.replace(/^https?:\/\//, '')}/staff</b> with restaurant code <b>{r.slug}</b> and a screen PIN.</p>
        <div className="cards">
          {screens.map(([t, d, href, kind]) => (
            <a key={t} href={href} target="_blank" className="card card-link screen-tile">
              <ScreenPreview kind={kind} />
              <b style={{ fontSize: 17 }}>{t}</b><span className="muted small">{d}</span>
            </a>
          ))}
        </div>
        <TeamClient outlet={r.slug} code={r.team_code || ''} joinUrl={`${site.url}/join?code=${r.team_code || ''}`} roles={rolesFor(r)} list={await teamOf(r)} max={TEAM[a.plan].max}
          used={Number((await one<{ n: string }>(`select count(*) n from "${r.schema_name}".qm_members`).catch(() => null))?.n || 0)} />
        <div className="row2">
          <section className="card">
            <h2 style={{ fontSize: 20, margin: '0 0 10px' }}>Get started</h2>
            {todo.map(([t, done, href]) => (
              <div key={t} className="todo">
                <span className={'dot' + (done ? ' done' : '')}>{done && <Check color="#fff" size={14} />}</span>
                <span style={{ flex: 1 }}>{href && !done ? <a href={href} target="_blank">{t}</a> : t}</span>
              </div>
            ))}
            <p className="muted small" style={{ marginBottom: 0 }}>Every screen opens only with its own PIN. Set the admin, kitchen and waiter PINs in Admin → Settings → Screen PINs.</p>
          </section>
          <section className="card">
            <h2 style={{ fontSize: 20, margin: '0 0 10px' }}>Subscription</h2>
            <div className="kv"><span>Plan</span><b>{a.state === 'trial' ? 'Growth (free trial)' : PLANS[r.plan].name}</b></div>
            <div className="kv"><span>Price</span><b>{inr(price(r.plan, r.billing, extra))} / {r.billing === 'yearly' ? 'year' : 'month'}{extra ? ` · ${OUTLET_DISCOUNT}% outlet discount` : ''}</b></div>
            <div className="kv"><span>Status</span><b><span className={'tag ' + a.state}>{a.state === 'grace' ? 'Payment due' : a.state[0].toUpperCase() + a.state.slice(1)}</span></b></div>
            <div className="kv" style={{ marginBottom: 12 }}><span>{a.state === 'trial' ? 'Trial ends' : a.state === 'active' ? 'Paid until' : 'Pay by'}</span><b>{day(a.until)}</b></div>
            <a href={`/account/billing${q}`} className="btn btn-dark btn-block">Plans and payments</a>
          </section>
        </div>
      </main>
    </>
  );
}
