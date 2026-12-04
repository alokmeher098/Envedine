import crypto from 'crypto';
import { cookies } from 'next/headers';

// The super-admin panel needs two things: an account listed in SUPERADMIN_EMAILS AND the secret
// SUPERADMIN_KEY. Without the key, someone who signs up first with your email still cannot get in.
// No key set = the panel stays locked.
const COOKIE = 'ed_sa';

function sign(accountId: string) {
  const key = process.env.SUPERADMIN_KEY || '';
  return crypto.createHmac('sha256', key).update('superadmin:' + accountId).digest('hex');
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
  const want = sign(accountId);
  return v.length === want.length && crypto.timingSafeEqual(Buffer.from(v), Buffer.from(want));
}

export async function unlockSuper(accountId: string) {
  (await cookies()).set(COOKIE, sign(accountId), {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 12 * 3600,
  });
}
