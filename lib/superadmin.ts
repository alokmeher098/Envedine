import crypto from 'crypto';
import { cookies } from 'next/headers';

// The super-admin panel needs two things: an account listed in SUPERADMIN_EMAILS AND the secret
// SUPERADMIN_KEY. Without the key, someone who signs up first with your email still cannot get in.
// No key set = the panel stays locked.
const COOKIE = 'ed_sa';

const HOURS = 12;

function sign(accountId: string, until: number) {
  const key = process.env.SUPERADMIN_KEY || '';
  return crypto.createHmac('sha256', key).update(`superadmin:${accountId}:${until}`).digest('hex');
}

export function superKeyMatches(given: string) {
  const key = process.env.SUPERADMIN_KEY || '';
  if (key.length < 16) return false;
  const a = crypto.createHash('sha256').update(given).digest(), b = crypto.createHash('sha256').update(key).digest();
  return crypto.timingSafeEqual(a, b);
}

export async function superUnlocked(accountId: string) {
  if ((process.env.SUPERADMIN_KEY || '').length < 16) return false;
  const v = (await cookies()).get(COOKIE)?.value || '';
  // The end time is part of the signature, so a copied cookie stops working after 12 hours.
  const until = Number(v.split('.')[0]);
  if (!Number.isSafeInteger(until) || until < Date.now()) return false;
  const want = `${until}.${sign(accountId, until)}`;
  return v.length === want.length && crypto.timingSafeEqual(Buffer.from(v), Buffer.from(want));
}

export async function unlockSuper(accountId: string) {
  const until = Date.now() + HOURS * 36e5;
  (await cookies()).set(COOKIE, `${until}.${sign(accountId, until)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: HOURS * 3600,
  });
}
