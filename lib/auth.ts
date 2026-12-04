import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { cookies, headers } from 'next/headers';
import { one, q } from './db';

export const SESSION_COOKIE = 'ed_session';
const SESSION_DAYS = 30;

export type Account = { id: string; email: string; name: string; phone: string; is_superadmin: boolean };

const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

export function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}
export function checkPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

function superadminEmails(): string[] {
  return (process.env.SUPERADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
}

// Creates a session and sets the login cookie (call from a route handler).
export async function startSession(accountId: string, email: string) {
  const token = crypto.randomBytes(32).toString('base64url');
  await q(`insert into sessions (token_hash, account_id, expires_at) values ($1, $2, now() + make_interval(days => $3))`, [sha256(token), accountId, SESSION_DAYS]);
  await q(`delete from sessions where expires_at < now()`);
  // Keep the super-admin flag in line with SUPERADMIN_EMAILS.
  await q(`update accounts set is_superadmin = $2 where id = $1`, [accountId, superadminEmails().includes(email.toLowerCase())]);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function endSession() {
  const jar = await cookies();
  const t = jar.get(SESSION_COOKIE)?.value;
  if (t) await q(`delete from sessions where token_hash = $1`, [sha256(t)]);
  jar.delete(SESSION_COOKIE);
}

export async function accountFromToken(token: string | undefined): Promise<Account | null> {
  if (!token) return null;
  return one<Account>(
    `select a.id, a.email, a.name, a.phone, a.is_superadmin from sessions s join accounts a on a.id = s.account_id
     where s.token_hash = $1 and s.expires_at > now()`,
    [sha256(token)],
  );
}

export async function currentAccount(): Promise<Account | null> {
  return accountFromToken((await cookies()).get(SESSION_COOKIE)?.value);
}

export async function clientIp(): Promise<string> {
  // Only trust what our own server or host adds: Netlify's header, or the LAST X-Forwarded-For entry
  // (added by our proxy). The first entries can be faked by the visitor to dodge rate limits.
  const h = await headers();
  const xff = (h.get('x-forwarded-for') || '').split(',').map((s) => s.trim()).filter(Boolean);
  return (h.get('x-nf-client-connection-ip') || xff[xff.length - 1] || h.get('x-real-ip') || 'local').slice(0, 60);
}

// Returns true when the action is allowed (fewer than max hits for this key in the window).
export async function rateLimit(key: string, max: number, windowSeconds: number): Promise<boolean> {
  const r = await one<{ n: string }>(`select count(*) as n from hits where key = $1 and at > now() - make_interval(secs => $2)`, [key, windowSeconds]);
  if (Number(r?.n || 0) >= max) return false;
  await q(`insert into hits (key) values ($1)`, [key]);
  if (Math.random() < 0.02) await q(`delete from hits where at < now() - interval '2 days'`);
  return true;
}

// Security log entry (kept for at least one year).
export async function audit(accountId: string | null, action: string, detail = '') {
  try {
    await q('insert into audit_log (account_id, action, detail, ip) values ($1, $2, $3, $4)', [accountId, action.slice(0, 60), detail.slice(0, 500), (await clientIp()).slice(0, 60)]);
    if (Math.random() < 0.01) await q(`delete from audit_log where at < now() - interval '400 days'`);
  } catch (e) {
    console.error('audit failed', e);
  }
}
