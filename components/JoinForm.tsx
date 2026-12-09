'use client';
import { useState } from 'react';

// Staff join a restaurant's team with its 6-letter team code. Without a login they create one here.
export default function JoinForm({ loggedIn, code: start = '' }: { loggedIn: boolean; code?: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body: Record<string, unknown> = Object.fromEntries(f);
    body.agree = f.get('agree') === 'on'; body.adult = f.get('adult') === 'on';
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/team/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Something went wrong. Please try again.');
      window.location.href = d.redirect || '/account';
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }
  return (
    <form className="auth-form" onSubmit={submit}>
      <label className="field">Team code<input name="code" defaultValue={start} required maxLength={6} placeholder="K7PQ2M" autoCapitalize="characters" autoCorrect="off" spellCheck={false} style={{ textTransform: 'uppercase', letterSpacing: 3, fontWeight: 700 }} /></label>
      {!loggedIn && <>
        <label className="field">Your name<input name="name" required maxLength={80} autoComplete="name" /></label>
        <label className="field">Mobile number<input name="phone" type="tel" required maxLength={20} autoComplete="tel" placeholder="+91 98765 43210" /></label>
        <label className="field">Email<input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
        <label className="field">Password<input name="password" type="password" required minLength={8} placeholder="At least 8 characters" autoComplete="new-password" /></label>
        <label className="check"><input type="checkbox" name="agree" required /><span>I have read and agree to the <a href="/terms" target="_blank">Terms</a> and the <a href="/privacy" target="_blank">Privacy notice</a>.</span></label>
        <label className="check"><input type="checkbox" name="adult" required />I am 18 or older.</label>
      </>}
      <button className="btn btn-lime btn-block" disabled={busy}>{busy ? 'Sending…' : 'Ask to join'}</button>
      <p className="msg err" role="alert">{err}</p>
    </form>
  );
}
