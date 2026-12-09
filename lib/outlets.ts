import { one } from '@/lib/db';
import { isSchemaName } from '@/lib/tenant';

export type OutletStats = { sales: number; orders: number; unpaid: number; low: number; items: number; team: number; upi: string; rating: number | null; reviews: number };

// Today's numbers for one outlet (its own time zone).
export async function outletStats(schema: string): Promise<OutletStats> {
  if (!isSchemaName(schema)) throw new Error('bad schema');
  const s = `"${schema}"`;
  const r = await one<Record<string, string | null>>(
    `with d as (select (date_trunc('day', now() at time zone tz)) at time zone tz as t0 from ${s}.qm_settings where id = 1)
     select (select coalesce(sum(total), 0) from ${s}.qm_bills, d where status = 'paid' and created_at >= d.t0) as sales,
            (select count(*) from ${s}.qm_orders, d where created_at >= d.t0 and status <> 'rejected') as orders,
            (select count(*) from ${s}.qm_bills where status = 'unpaid') as unpaid,
            (select count(*) from ${s}.qm_stock where qty <= low_at) as low,
            (select count(*) from ${s}.qm_items) as items,
            (select count(*) from ${s}.qm_members) as team,
            (select upi_id from ${s}.qm_settings where id = 1) as upi,
            (select round(avg((food + service) / 2.0), 1) from ${s}.qm_feedback where created_at > now() - interval '30 days') as rating,
            (select count(*) from ${s}.qm_feedback where created_at > now() - interval '30 days') as reviews`,
  );
  return {
    sales: Number(r?.sales || 0), orders: Number(r?.orders || 0), unpaid: Number(r?.unpaid || 0), low: Number(r?.low || 0),
    items: Number(r?.items || 0), team: Number(r?.team || 0), upi: r?.upi || '', rating: r?.rating == null ? null : Number(r.rating), reviews: Number(r?.reviews || 0),
  };
}

export type OutletReport = { bills: number; sales: number; discount: number; gst: number; expenses: number; profit: number; orders: number; avgBill: number };

// Sales and expenses for one outlet between two dates (inclusive, in the outlet's time zone).
export async function outletReport(schema: string, from: string, to: string): Promise<OutletReport> {
  if (!isSchemaName(schema)) throw new Error('bad schema');
  const s = `"${schema}"`;
  const r = await one<Record<string, string>>(
    `with z as (select tz from ${s}.qm_settings where id = 1),
          w as (select ($1::date)::timestamp at time zone z.tz as a, ($2::date + 1)::timestamp at time zone z.tz as b from z)
     select (select count(*) from ${s}.qm_bills, w where status = 'paid' and created_at >= w.a and created_at < w.b) as bills,
            (select coalesce(sum(total), 0) from ${s}.qm_bills, w where status = 'paid' and created_at >= w.a and created_at < w.b) as sales,
            (select coalesce(sum(discount), 0) from ${s}.qm_bills, w where status = 'paid' and created_at >= w.a and created_at < w.b) as discount,
            (select coalesce(sum(cgst + sgst), 0) from ${s}.qm_bills, w where status = 'paid' and created_at >= w.a and created_at < w.b) as gst,
            (select count(*) from ${s}.qm_orders, w where status <> 'rejected' and created_at >= w.a and created_at < w.b) as orders,
            (select coalesce(sum(amount), 0) from ${s}.qm_expenses where day between $1::date and $2::date) as expenses`,
    [from, to],
  );
  const sales = Number(r?.sales || 0), gst = Number(r?.gst || 0), expenses = Number(r?.expenses || 0), bills = Number(r?.bills || 0);
  return { bills, sales, discount: Number(r?.discount || 0), gst, expenses, orders: Number(r?.orders || 0), profit: sales - gst - expenses, avgBill: bills ? sales / bills : 0 };
}

export function isDay(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));
}
