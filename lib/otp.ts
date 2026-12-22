import nodemailer from 'nodemailer';
import crypto from 'crypto';
import { one, q } from './db';
import { rateLimit } from './auth';

// One-time 6-digit codes sent by email (our own mail server) or SMS (our own gateway) for two-step sign-in.
// Codes are stored only as a hash, last 10 minutes and allow 5 tries.
export type Channel = 'email' | 'sms';
export type Purpose = 'login' | 'setup' | 'disable';

// Local testing only: print codes in the server log instead of sending them. Never set OTP_DEV_LOG on a real server.
const devLog = () => process.env.NODE_ENV !== 'production' || process.env.OTP_DEV_LOG === '1';
const hash = (accountId: string, code: string) => crypto.createHash('sha256').update(accountId + ':' + code).digest('hex');
export const phoneDigits = (p: string) => (p || '').replace(/\D/g, '').slice(-10);

export function canSend(ch: Channel) {
  if (devLog()) return true;
  return ch === 'email' ? !!(process.env.SMTP_HOST && process.env.MAIL_FROM) : !!process.env.SMS_GATEWAY_URL;
}

export function mask(ch: Channel, to: string) {
  if (ch === 'sms') return '******' + phoneDigits(to).slice(-4);
  const [u, d] = to.split('@');
  return (u.slice(0, 2) || '') + '***@' + (d || '');
}

async function deliver(ch: Channel, to: string, code: string) {
  const text = `${code} is your Envedine sign-in code. It expires in 10 minutes. Do not share it with anyone.`;
  if (devLog() && !(ch === 'email' ? process.env.SMTP_HOST : process.env.SMS_GATEWAY_URL)) {
    console.log(`[dev] ${ch} code for ${to}: ${code}`);
    return true;
  }
  try {
    if (ch === 'email') {
      // Your own mail server (SMTP), e.g. the mailbox that comes with your domain or one you run on your VPS.
      const port = Number(process.env.SMTP_PORT || 587);
      const t = nodemailer.createTransport({
        host: process.env.SMTP_HOST, port, secure: port === 465, requireTLS: port === 587,
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' } : undefined,
      });
      await t.sendMail({ from: `Envedine <${process.env.MAIL_FROM}>`, to, subject: `${code} is your Envedine code`, text });
      return true;
    }
    // Your own SMS gateway, e.g. an Android phone with a SIM that sends texts when it gets this request.
    const r = await fetch(process.env.SMS_GATEWAY_URL as string, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(process.env.SMS_GATEWAY_TOKEN ? { Authorization: `Bearer ${process.env.SMS_GATEWAY_TOKEN}` } : {}) },
      body: JSON.stringify({ to: '+91' + phoneDigits(to), text }),
    });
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
  if (!/^\d{6}$/.test(c)) return null;
  // The try is counted before the code is compared, so many tries at the same moment cannot get past the limit of 5.
  const row = await one<{ id: string; code_hash: string; channel: Channel }>(
    `update login_codes set attempts = attempts + 1 where attempts < 5 and id =
       (select id from login_codes where account_id = $1 and purpose = $2 and expires_at > now() order by created_at desc limit 1)
     returning id, code_hash, channel`,
    [accountId, purpose]);
  if (!row) return null;
  const ok = crypto.timingSafeEqual(Buffer.from(row.code_hash), Buffer.from(hash(accountId, c)));
  if (!ok) return null;
  // Used once only, even when the same code arrives twice at the same moment.
  return (await one('delete from login_codes where id = $1 returning id', [row.id])) ? row.channel : null;
}
