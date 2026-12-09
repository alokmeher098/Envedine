import { redirect } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import { currentAccount } from '@/lib/auth';
import { inr } from '@/lib/plans';
import { combinedReport, reportRange } from '@/lib/report';

export const metadata = { title: 'Combined report' };
export const dynamic = 'force-dynamic';

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const me = await currentAccount();
  if (!me) redirect('/login');
  const sp = await searchParams;
  const { from, to } = reportRange(sp.from, sp.to);
  const { rows, total } = await combinedReport(me.id, from, to);
  const best = rows.reduce<string | null>((b, x) => (x.r && (!b || x.r.sales > (rows.find((y) => y.o.slug === b)?.r?.sales || 0)) ? x.o.slug : b), null);
  const share = (v: number) => (total.sales ? Math.round((v / total.sales) * 100) : 0);
  return (
    <>
      <AppHeader name={me.name} superadmin={me.is_superadmin} />
      <main className="wrap app-main">
        <a href="/account" style={{ fontWeight: 600 }}>← Back to account</a>
        <h1 style={{ fontSize: 'clamp(28px, 4vw, 36px)', margin: 0 }}>Combined report</h1>
        <form className="card report-range" method="get">
          <label className="field">From<input type="date" name="from" defaultValue={from} max={to} /></label>
          <label className="field">To<input type="date" name="to" defaultValue={to} /></label>
          <button className="btn btn-dark">Show</button>
          <a className="btn btn-line" href={`/api/account/report?from=${from}&to=${to}`}>Download for Excel</a>
        </form>
        <div className="cards">
          <div className="card"><b style={{ fontSize: 26, fontFamily: 'var(--display)' }}>{inr(total.sales)}</b><div className="muted small">Sales, all outlets</div></div>
          <div className="card"><b style={{ fontSize: 26, fontFamily: 'var(--display)' }}>{total.bills}</b><div className="muted small">Paid bills</div></div>
          <div className="card"><b style={{ fontSize: 26, fontFamily: 'var(--display)' }}>{inr(total.expenses)}</b><div className="muted small">Expenses</div></div>
          <div className="card"><b style={{ fontSize: 26, fontFamily: 'var(--display)', color: total.profit < 0 ? 'var(--bad)' : undefined }}>{inr(total.profit)}</b><div className="muted small">Profit (sales − GST − expenses)</div></div>
        </div>
        <section className="card outlets">
          <div className="table-box">
            <table className="t">
              <thead><tr><th>Outlet</th><th className="r">Bills</th><th className="r">Sales</th><th className="r">Share</th><th className="r">Discounts</th><th className="r">GST</th><th className="r">Expenses</th><th className="r">Profit</th><th className="r">Average bill</th></tr></thead>
              <tbody>
                {rows.map(({ o, r }) => (
                  <tr key={o.id}>
                    <th scope="row"><a href={`/account?o=${o.slug}`}>{o.name}</a>{best === o.slug && rows.length > 1 ? <span className="tag active" style={{ marginLeft: 8 }}>Top seller</span> : null}{o.city ? <div className="muted small">{o.city}</div> : null}</th>
                    {r ? (<>
                      <td className="r">{r.bills}</td><td className="r"><b>{inr(r.sales)}</b></td>
                      <td className="r"><span className="bar-cell"><i style={{ width: Math.max(2, share(r.sales) * 0.6) + 'px' }} />{share(r.sales)}%</span></td>
                      <td className="r">{inr(r.discount)}</td><td className="r">{inr(r.gst)}</td><td className="r">{inr(r.expenses)}</td>
                      <td className="r" style={{ color: r.profit < 0 ? 'var(--bad)' : undefined }}><b>{inr(r.profit)}</b></td><td className="r">{inr(r.avgBill)}</td>
                    </>) : <td colSpan={8} className="muted">Could not load this outlet.</td>}
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><th scope="row">Total</th><td className="r"><b>{total.bills}</b></td><td className="r"><b>{inr(total.sales)}</b></td><td className="r">100%</td><td className="r">{inr(total.discount)}</td><td className="r">{inr(total.gst)}</td><td className="r">{inr(total.expenses)}</td><td className="r"><b>{inr(total.profit)}</b></td><td className="r">{inr(total.avgBill)}</td></tr></tfoot>
            </table>
          </div>
          <p className="muted small" style={{ margin: 0 }}>Sales are paid bills including GST. Profit = sales − GST − expenses entered in each outlet’s Expenses tab (add stock purchases there too). Dates use each outlet’s own time zone.</p>
        </section>
      </main>
    </>
  );
}
