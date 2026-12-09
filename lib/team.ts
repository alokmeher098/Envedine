import { one, q, tx } from './db';
import { access, TEAM, type RestaurantRow } from './plans';

// Staff join a restaurant's team with its team code and their own account; the owner approves with a role.
export const ROLES = ['waiter', 'kitchen', 'cashier', 'manager'] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABEL: Record<Role, string> = { waiter: 'Waiter', kitchen: 'Kitchen (chef)', cashier: 'Cashier', manager: 'Manager' };
// The screen each role opens.
export const ROLE_PAGE: Record<Role, [string, string]> = {
  waiter: ['waiter.html', 'Waiter screen'], kitchen: ['kitchen.html', 'Kitchen screen'], cashier: ['admin.html', 'Billing (admin) screen'], manager: ['admin.html', 'Admin screen'],
};

export type Membership = { id: string; status: string; slug: string; name: string; city: string; member_id: string | null; panels: string[] | null; active: boolean | null };

export const isSchema = (s: string) => /^r_[a-z0-9]{8,32}$/.test(s);

// The restaurant's own team row id for an approved staff account, or null.
export async function staffMemberId(accountId: string, restaurantId: string): Promise<string | null> {
  const t = await one<{ member_id: string }>(`select member_id from team_members where account_id = $1 and restaurant_id = $2 and status = 'active' and member_id is not null`, [accountId, restaurantId]);
  return t?.member_id ?? null;
}

// Every team this account asked to join, with its role from the restaurant's team list.
export async function membershipsOf(accountId: string): Promise<Membership[]> {
  const rows = await q<{ id: string; status: string; slug: string; name: string; city: string; member_id: string | null; schema_name: string }>(
    `select t.id, t.status, r.slug, r.name, r.city, t.member_id, r.schema_name from team_members t join restaurants r on r.id = t.restaurant_id
     where t.account_id = $1 and r.deleted_at is null and t.status in ('pending', 'active') order by t.created_at`, [accountId]);
  return Promise.all(rows.map(async (m) => {
    let panels: string[] | null = null, active: boolean | null = null;
    if (m.member_id && isSchema(m.schema_name)) {
      const x = await one<{ panels: string[]; active: boolean }>(`select panels, active from "${m.schema_name}".qm_members where id = $1`, [m.member_id]).catch(() => null);
      if (x) { panels = x.panels; active = x.active; }
    }
    return { id: m.id, status: m.status, slug: m.slug, name: m.name, city: m.city, member_id: m.member_id, panels, active };
  }));
}

export type Request = { id: string; status: string; name: string; email: string; phone: string; created_at: string; member_id: string | null; panels: string[] | null; active: boolean | null };

// The owner's view: requests waiting and staff who joined with their own account.
export async function teamOf(r: RestaurantRow): Promise<Request[]> {
  const rows = await q<Request>(
    `select t.id, t.status, a.name, a.email, a.phone, t.created_at, t.member_id from team_members t join accounts a on a.id = t.account_id
     where t.restaurant_id = $1 and t.status in ('pending', 'active') order by t.status desc, t.created_at`, [r.id]);
  if (!isSchema(r.schema_name)) return rows;
  return Promise.all(rows.map(async (m) => {
    const x = m.member_id ? await one<{ panels: string[]; active: boolean }>(`select panels, active from "${r.schema_name}".qm_members where id = $1`, [m.member_id]).catch(() => null) : null;
    return { ...m, panels: x?.panels ?? null, active: x?.active ?? null };
  }));
}

export function rolesFor(r: RestaurantRow): Role[] {
  const allowed = TEAM[access(r).plan].panels;
  return ROLES.filter((x) => allowed.includes(x));
}

// Approves (or changes the role of) a staff account: adds them to the restaurant's team list without a PIN.
export async function approve(r: RestaurantRow, id: string, role: Role): Promise<string | null> {
  if (!rolesFor(r).includes(role)) return 'Your plan does not include this role. Upgrade to Growth for waiter and cashier logins.';
  if (!isSchema(r.schema_name)) return 'Restaurant not found.';
  const S = `"${r.schema_name}"`;
  return tx(async (c) => {
    const t = (await c.query(`select t.id, t.account_id, t.member_id, a.name from team_members t join accounts a on a.id = t.account_id
                               where t.id = $1 and t.restaurant_id = $2 and t.status in ('pending', 'active') for update of t`, [id, r.id])).rows[0];
    if (!t) return 'This request was not found.';
    const exists = t.member_id ? (await c.query(`select 1 from ${S}.qm_members where id = $1`, [t.member_id])).rowCount : 0;
    if (!exists) {
      const max = TEAM[access(r).plan].max;
      const n = Number((await c.query(`select count(*) n from ${S}.qm_members`)).rows[0].n);
      if (max > 0 && n >= max) return `Your plan allows up to ${max} team members. Upgrade for more, or remove someone first.`;
    }
    const m = (await c.query(
      `insert into ${S}.qm_members (name, pin_key, panels, account_id) values ($1, $2, $3, $4)
       on conflict (pin_key) do update set panels = excluded.panels, active = true, name = excluded.name returning id`,
      [String(t.name).slice(0, 40), 'acct:' + t.account_id, [role], t.account_id])).rows[0];
    await c.query(`update team_members set status = 'active', member_id = $2, decided_at = now() where id = $1`, [id, m.id]);
    return null;
  });
}

export async function reject(r: RestaurantRow, id: string, removeMember: boolean) {
  const t = await one<{ member_id: string | null }>(`update team_members set status = $3, decided_at = now() where id = $1 and restaurant_id = $2 returning member_id`,
    [id, r.id, removeMember ? 'left' : 'rejected']);
  if (t?.member_id && isSchema(r.schema_name)) await q(`delete from "${r.schema_name}".qm_members where id = $1`, [t.member_id]);
}
