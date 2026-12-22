import { NextResponse } from 'next/server';
import { staffMemberId } from '@/lib/team';
import { pool } from '@/lib/db';
import { accountFromToken, clientIp, rateLimit, SESSION_COOKIE } from '@/lib/auth';
import { bySlug, canManage } from '@/lib/restaurant';
import { access, STARTER_TABLES, TEAM } from '@/lib/plans';
import { isSchemaName } from '@/lib/tenant';

export const runtime = 'nodejs';

// The restaurant screens (menu, kitchen, waiter, admin) call these database functions.
// Every function checks its own PIN inside the restaurant's schema; this route adds the
// subscription check, the plan limits and the owner's website login.
const ALLOWED = new Set([
  'qm_public', 'qm_menu', 'qm_place_order', 'qm_cancel_order', 'qm_cart_paid', 'qm_refund_done', 'qm_set_open', 'qm_guest', 'qm_group_start', 'qm_group_join', 'qm_group_leave', 'qm_call', 'qm_add_feedback', 'qm_check', 'qm_kitchen',
  'qm_update_order', 'qm_done_call', 'qm_admin', 'qm_save_settings', 'qm_save_item', 'qm_set_available',
  'qm_delete_item', 'qm_move_item', 'qm_create_bill', 'qm_pay_bill', 'qm_cancel_bill',
  'qm_save_expense', 'qm_delete_expense', 'qm_save_staff', 'qm_mark_attendance', 'qm_range',
  'qm_save_stock', 'qm_stock_move', 'qm_delete_stock', 'qm_save_member', 'qm_delete_member', 'qm_set_table', 'qm_set_special', 'qm_customer', 'qm_split_table', 'qm_set_owner_pin', 'qm_offline_series', 'qm_offline_sync',
]);
const GROWTH_ONLY = new Set(['qm_set_special', 'qm_save_expense', 'qm_delete_expense', 'qm_save_staff', 'qm_mark_attendance', 'qm_range', 'qm_save_stock', 'qm_stock_move', 'qm_delete_stock']);

// Argument names and types of each function (the same for every restaurant).
const argTypes = new Map<string, Record<string, string>>();
async function typesOf(schema: string, fn: string) {
  const hit = argTypes.get(fn);
  if (hit) return hit;
  const r = await pool.query(
    `select p.proargnames as names, array(select format_type(t, null) from unnest(p.proargtypes) t) as types
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = $1 and p.proname = $2`,
    [schema, fn],
  );
  if (!r.rowCount) return null;
  const m: Record<string, string> = Object.create(null);
  (r.rows[0].names || []).forEach((a: string, i: number) => { m[a] = r.rows[0].types[i]; });
  argTypes.set(fn, m);
  return m;
}

const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (error: string) => json({ error });

export async function POST(req: Request, ctx: { params: Promise<{ slug: string; fn: string }> }) {
  const { slug, fn } = await ctx.params;
  if (!ALLOWED.has(fn)) return json({ message: 'Unknown function' }, 404);
  const r = await bySlug(slug);
  if (!r || !isSchemaName(r.schema_name)) return json({ message: 'Restaurant not found' }, 404);

  if (Number(req.headers.get('content-length') || 0) > 2_000_000) return json({ message: 'Request too large' }, 413);
  let args: Record<string, unknown>;
  const body = await req.text();
  if (body.length > 2_000_000) return json({ message: 'Request too large' }, 413);
  try { args = JSON.parse(body) || {}; } catch { args = {}; }
  if (typeof args !== 'object' || Array.isArray(args)) args = {};

  const acc = access(r);
  if (!acc.ok && fn !== 'qm_public') {
    return fail(acc.state === 'suspended' || acc.state === 'cancelled'
      ? 'This restaurant’s online menu is switched off. Please ask the staff.'
      : 'This restaurant’s Envedine plan has ended. Please ask the staff, or the owner can renew at envedine.com/account.');
  }
  if (acc.plan === 'cart' && fn.startsWith('qm_offline')) return fail('Bills are part of the Starter plan.');
  if (acc.plan === 'starter' || acc.plan === 'cart') {
    if (GROWTH_ONLY.has(fn)) return fail('This is part of the Growth plan. Upgrade in your Envedine account.');
    if (acc.plan === 'cart' && fn === 'qm_create_bill' && !/^TA-\d+$/.test(String(args.p_table || ''))) return fail('A food cart takes token orders only.');
    if (fn === 'qm_save_settings') {
      const d = (args.p_data || {}) as Record<string, unknown>;
      if ((d.managerPin && d.managerPin !== 'off') || (d.cashierPin && d.cashierPin !== 'off')) return fail('Manager and cashier logins are part of the Growth plan.');
      if (acc.plan === 'cart' && Array.isArray(d.halls) && d.halls.length) return fail('Halls are part of the Pro plan.');
      if (acc.plan === 'starter' && d.tables != null && d.tables !== '' && Number(d.tables) > STARTER_TABLES) return fail(`The Starter plan allows up to ${STARTER_TABLES} tables. Upgrade to Growth for more.`);
    }
  }

  // Guests are not signed in, so limit how often one network can place orders, call staff or rate.
  const ip = await clientIp();
  const LIMITS: Record<string, [number, number]> = { qm_place_order: [30, 600], qm_call: [20, 600], qm_group_start: [15, 600], qm_group_join: [30, 600], qm_cancel_order: [20, 600], qm_add_feedback: [20, 3600], qm_offline_series: [30, 86400] };
  if (LIMITS[fn] && !(await rateLimit(`${fn}:${r.id}:${ip}`, LIMITS[fn][0], LIMITS[fn][1]))) return fail('Too many requests from this network. Please wait a few minutes or ask a waiter.');

  // Guests cancelling their own order is a Food Cart plan feature.
  if (fn === 'qm_cancel_order' && acc.plan !== 'cart') return fail('Please ask the staff to cancel your order.');

  // Team size and panels come from the plan, never from the browser.
  if (fn === 'qm_save_member') {
    const t = TEAM[acc.plan];
    args = { ...args, p_max: t.max, p_allowed: t.panels.join(',') };
  }

  const types = await typesOf(r.schema_name, fn);
  if (!types) return json({ message: 'Unknown function' }, 404);
  const keys = Object.keys(args).filter((k) => k in types);
  const vals = keys.map((k) => { const v = args[k]; return v === null || v === undefined ? null : typeof v === 'object' ? JSON.stringify(v) : String(v); });

  const cookie = req.headers.get('cookie') || '';
  const token = /(?:^|;\s*)ed_session=([^;]+)/.exec(cookie)?.[1];
  const acct = token && SESSION_COOKIE === 'ed_session' ? await accountFromToken(decodeURIComponent(token)) : null;
  const owner = await canManage(acct, r);
  // Staff signed in with their own account, approved by the owner (team code): their screens open without a PIN.
  const staff = acct && !owner ? await staffMemberId(acct.id, r.id) : null;

  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query(`set local statement_timeout = '10s'`);
    await c.query(`select set_config('envedine.ip', $1, true)`, [ip]);
    await c.query(`select set_config('envedine.plan', $1, true)`, [acc.plan]);
    if (owner) await c.query(`select set_config('envedine.owner', '1', true)`);
    if (staff) await c.query(`select set_config('envedine.staff', $1, true)`, [staff]);
    // Team size and panels follow the plan (members beyond it are paused until the owner upgrades).
    await c.query(`select set_config('envedine.team_max', $1, true), set_config('envedine.team_panels', $2, true)`, [String(TEAM[acc.plan].max), TEAM[acc.plan].panels.join(',')]);
    const sql = `select to_jsonb("${r.schema_name}"."${fn}"(${keys.map((k, i) => `"${k}" => $${i + 1}::${types[k]}`).join(', ')})) as r`;
    const out = await c.query(sql, vals);
    await c.query('commit');
    let data = out.rows[0].r;
    if (fn === 'qm_public' && data && typeof data === 'object') data = { ...data, plan: acc.plan, access: acc.state };
    return json(data);
  } catch (e) {
    await c.query('rollback').catch(() => {});
    const err = e as { code?: string; message?: string };
    if (err.code === '22P02' || err.code === '22007' || err.code === '22008') return json({ message: 'Please check what you entered.' }, 400);
    console.error('rpc failed', fn, err.message);
    return json({ message: 'Something went wrong. Please try again.' }, 500);
  } finally {
    c.release();
  }
}
