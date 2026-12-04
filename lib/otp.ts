import crypto from 'crypto';
import { one, q } from './db';
import { rateLimit } from './auth';

// One-time 6-digit codes sent by email (Brevo) or SMS (Fast2SMS) for two-step sign-in.
// Codes are stored only as a hash, last 10 minutes and allow 5 tries.
export type Channel = 'email' | 'sms';
export type Purpose = 'login' | 'setup' | 'disable';

// Local testing only: print codes in the server log instead of sending them. Never set OTP_DEV_LOG on a real server.
const devLog = () => process.env.NODE_ENV !== 'production' || process.env.OTP_DEV_LOG === '1';
const hash = (accountId: string, code: string) => crypto.createHash('sha256').update(accountId + ':' + code).digest('hex');
export const phoneDigits = (p: string) => (p || '').replace(/\D/g, '').slice(-10);

export function canSend(ch: Channel) {
  if (devLog()) return true;
  return ch === 'email' ? !!(process.env.BREVO_API_KEY && process.env.MAIL_FROM) : !!process.env.FAST2SMS_API_KEY;
}

export function mask(ch: Channel, to: string) {
  if (ch === 'sms') return '******' + phoneDigits(to).slice(-4);
  const [u, d] = to.split('@');
  return (u.slice(0, 2) || '') + '***@' + (d || '');
}

async function deliver(ch: Channel, to: string, code: string) {
  const text = `${code} is your Envedine sign-in code. It expires in 10 minutes. Do not share it with anyone.`;
  if (devLog() && !(ch === 'email' ? process.env.BREVO_API_KEY : process.env.FAST2SMS_API_KEY)) {
    console.log(`[dev] ${ch} code for ${to}: ${code}`);
    return true;
  }
  try {
    if (ch === 'email') {
      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': process.env.BREVO_API_KEY || '', 'Content-Type': 'application/json' },
        body: JSON.stringify({ sender: { email: process.env.MAIL_FROM, name: 'Envedine' }, to: [{ email: to }], subject: `${code} is your Envedine code`, textContent: text }),
      });
      return r.ok;
    }
    const u = new URL('https://www.fast2sms.com/dev/bulkV2');
    u.searchParams.set('route', 'otp'); u.searchParams.set('variables_values', code); u.searchParams.set('numbers', phoneDigits(to));
    const r = await fetch(u, { headers: { authorization: process.env.FAST2SMS_API_KEY || '' } });
    return r.ok;
  } catch (e) {
    console.error('code delivery failed', ch, (e as Error).message);
    return false;
  }
}

// Sends a new code. Returns an error message, or null when sent.
export async function sendCode(accountId: string, purpose: Purpose, ch: Channel, to: string): Promise<string | null> {
  if (!canSend(ch)) return ch === 'sms' ? 'SMS codes are not available yet.' : 'Email codes are not available yet.';
  if (ch === 'sms' && phoneDigits(to).length !== 10) return 'Please add a 10-digit mobile number to your account first.';
  if (!(await rateLimit('otp:' + accountId, 5, 3600))) return 'Too many codes sent. Please wait an hour.';
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await q('delete from login_codes where account_id = $1 and purpose = $2', [accountId, purpose]);
  await q(`insert into login_codes (account_id, purpose, channel, code_hash, expires_at) values ($1, $2, $3, $4, now() + interval '10 minutes')`,
    [accountId, purpose, ch, hash(accountId, code)]);
  return (await deliver(ch, to, code)) ? null : 'Could not send the code. Please try again.';
}

// Checks a code; it can be used only once. Returns the channel it was sent to, or null.
export async function checkCode(accountId: string, purpose: Purpose, code: string): Promise<Channel | null> {
  const c = String(code || '').replace(/\s/g, '');
  const row = await one<{ id: string; code_hash: string; channel: Channel; attempts: number }>(
    `select id, code_hash, channel, attempts from login_codes where account_id = $1 and purpose = $2 and expires_at > now() order by created_at desc limit 1`,
    [accountId, purpose]);
  if (!row || row.attempts >= 5 || !/^\d{6}$/.test(c)) return null;
  const ok = crypto.timingSafeEqual(Buffer.from(row.code_hash), Buffer.from(hash(accountId, c)));
  if (!ok) { await q('update login_codes set attempts = attempts + 1 where id = $1', [row.id]); return null; }
  await q('delete from login_codes where id = $1', [row.id]);
  return row.channel;
}
