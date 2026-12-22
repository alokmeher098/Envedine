import { one, q } from './db';
import type { Account } from './auth';
import { superUnlocked } from './superadmin';
import type { RestaurantRow } from './plans';

const COLS = 'id, slug, schema_name, name, city, owner_id, plan, billing, status, trial_ends_at, paid_until, created_at, team_code';

// Short cache so every guest phone poll does not hit the restaurants table.
const cache = new Map<string, { r: RestaurantRow | null; at: number }>();

export async function bySlug(slug: string): Promise<RestaurantRow | null> {
  if (!/^[a-z0-9-]{3,50}$/.test(slug)) return null;
  const hit = cache.get(slug);
  if (hit && Date.now() - hit.at < 10_000) return hit.r;
  const r = await one<RestaurantRow>(`select ${COLS} from restaurants where slug = $1 and deleted_at is null`, [slug]);
  cache.set(slug, { r, at: Date.now() });
  if (cache.size > 5000) cache.clear();
  return r;
}

export function forgetSlug(slug: string) {
  cache.delete(slug);
}

export async function ownedBy(accountId: string): Promise<RestaurantRow[]> {
  return q<RestaurantRow>(`select ${COLS} from restaurants where owner_id = $1 and deleted_at is null order by created_at`, [accountId]);
}

// The outlet chosen with ?o=<slug>, or the owner's first outlet.
export function pickOutlet(list: RestaurantRow[], slug?: string | null) {
  return list.find((r) => r.slug === slug) || list[0];
}
// The owner's first (oldest) outlet pays full price; every other outlet gets the multi-outlet discount.
export function isExtraOutlet(list: RestaurantRow[], r: RestaurantRow) {
  return list.length > 1 && list[0].id !== r.id;
}

// The owner, or the super-admin after typing the secret key (the email alone is not enough: anyone can sign up with it).
export async function canManage(a: Account | null, r: RestaurantRow): Promise<boolean> {
  return !!a && (a.id === r.owner_id || (a.is_superadmin && (await superUnlocked(a.id))));
}
