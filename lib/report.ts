import { ownedBy } from '@/lib/restaurant';
import { isDay, outletReport, type OutletReport } from '@/lib/outlets';

// Date range from the query string; defaults to the first of this month up to today (India time).
export function reportRange(from?: string | null, to?: string | null) {
  const today = new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10);
  let f = isDay(from) ? from : today.slice(0, 8) + '01', t = isDay(to) ? to : today;
  if (f > t) [f, t] = [t, f];
  // At most about a year at a time.
  if (Date.parse(t) - Date.parse(f) > 400 * 864e5) f = new Date(Date.parse(t) - 400 * 864e5).toISOString().slice(0, 10);
  return { from: f, to: t };
}

export async function combinedReport(accountId: string, from: string, to: string) {
  const outlets = await ownedBy(accountId);
  const rows = await Promise.all(outlets.map(async (o) => ({ o, r: await outletReport(o.schema_name, from, to).catch(() => null) })));
  const zero: OutletReport = { bills: 0, sales: 0, discount: 0, gst: 0, expenses: 0, profit: 0, orders: 0, avgBill: 0 };
  const total = rows.reduce((t, x) => {
    const r = x.r || zero;
    return { bills: t.bills + r.bills, sales: t.sales + r.sales, discount: t.discount + r.discount, gst: t.gst + r.gst, expenses: t.expenses + r.expenses, profit: t.profit + r.profit, orders: t.orders + r.orders, avgBill: 0 };
  }, zero);
  total.avgBill = total.bills ? total.sales / total.bills : 0;
  return { rows, total };
}
