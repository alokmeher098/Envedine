import { NextResponse } from 'next/server';
import { currentAccount } from '@/lib/auth';
import { combinedReport, reportRange } from '@/lib/report';

export const runtime = 'nodejs';

// CSV (opens in Excel) of every outlet's sales, GST, expenses and profit for a date range.
export async function GET(req: Request) {
  const a = await currentAccount();
  if (!a) return NextResponse.json({ error: 'Please log in again.' }, { status: 401 });
  const u = new URL(req.url);
  const { from, to } = reportRange(u.searchParams.get('from'), u.searchParams.get('to'));
  const { rows, total } = await combinedReport(a.id, from, to);
  const cell = (v: string | number) => { const s = String(v); if (/^-?\d+(\.\d+)?$/.test(s)) return s; return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? '"' + s.replace(/"/g, '""').replace(/^([=+\-@])/, "'$1") + '"' : s; };
  const n = (x: number) => x.toFixed(2);
  const lines = [['Outlet', 'City', 'Bills', 'Orders', 'Sales (incl. GST)', 'Discounts', 'GST collected', 'Expenses', 'Profit (sales - GST - expenses)', 'Average bill']];
  rows.forEach(({ o, r }) => lines.push([o.name, o.city, String(r?.bills ?? ''), String(r?.orders ?? ''), n(r?.sales || 0), n(r?.discount || 0), n(r?.gst || 0), n(r?.expenses || 0), n(r?.profit || 0), n(r?.avgBill || 0)]));
  lines.push(['Total', '', String(total.bills), String(total.orders), n(total.sales), n(total.discount), n(total.gst), n(total.expenses), n(total.profit), n(total.avgBill)]);
  const csv = '﻿' + lines.map((l) => l.map(cell).join(',')).join('\r\n') + '\r\n';
  return new NextResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="envedine-outlets-${from}-to-${to}.csv"`, 'Cache-Control': 'no-store' } });
}
