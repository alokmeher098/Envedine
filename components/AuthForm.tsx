'use client';
import { useEffect, useState } from 'react';

export default function AuthForm({ mode }: { mode: 'signup' | 'login' }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [need2fa, setNeed2fa] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [kind, setKind] = useState('restaurant');
  useEffect(() => { if (/[?&]plan=cart\b/.test(location.search)) setKind('cart'); }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>, resend = false) {
    e.preventDefault();
    const form = (e.currentTarget as HTMLElement).closest('form') as HTMLFormElement;
    const f = new FormData(form);
    const body: Record<string, unknown> = Object.fromEntries(f);
    if (resend) { body.resend = true; delete body.code; }
    if (mode === 'signup') { body.agree = f.get('agree') === 'on'; body.adult = f.get('adult') === 'on'; body.marketing = f.get('marketing') === 'on'; }
    setBusy(true); setErr('');
    try {
      const r = await fetch(`/api/auth/${mode}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (d.need2fa) { setNeed2fa(true); if (d.sentTo) setSentTo(d.sentTo); }
      if (!r.ok) throw new Error(d.error || 'Something went wrong. Please try again.');
      if (d.need2fa) { setBusy(false); return; }
      window.location.href = d.redirect || '/account';
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  }
  if (mode === 'login') {
    return (
      <form className="auth-form" onSubmit={submit}>
        <div><h2>Log in</h2><p className="muted" style={{ margin: 0 }}>New here? <a href="/signup">Start a free trial</a></p><p className="muted small" style={{ margin: '4px 0 0' }}>Waiter, chef or cashier? Use <a href="/staff">Staff login</a>.</p></div>
        <label className="field">Email<input name="email" type="email" required autoComplete="email" /></label>
        <label className="field">Password<input name="password" type="password" required autoComplete="current-password" /></label>
        {need2fa && <>
          <p className="muted small" style={{ margin: 0 }}>We sent a 6-digit code to <b>{sentTo}</b>. It expires in 10 minutes.</p>
          <label className="field">6-digit code<input name="code" inputMode="numeric" pattern="[0-9 ]{6,7}" maxLength={7} required autoComplete="one-time-code" autoFocus /></label>
          <button type="button" className="btn btn-line btn-sm" disabled={busy} onClick={(e) => submit(e as unknown as React.FormEvent<HTMLFormElement>, true)}>Send a new code</button>
        </>}
        <button className="btn btn-lime btn-block" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        <p className="msg err" role="alert">{err}</p>
        <p className="muted small" style={{ margin: 0 }}>Forgot your password? Contact us and we will reset it for you.</p>
      </form>
    );
  }
  return (
    <form className="auth-form" onSubmit={submit}>
      <div><h2>Start your free trial</h2><p className="muted" style={{ margin: 0 }}>Already have an account? <a href="/login">Log in</a></p></div>
      <label className="field">Type of business<select name="kind" value={kind} onChange={(e) => setKind(e.target.value)}><option value="restaurant">Restaurant or cafe</option><option value="cart">Food cart or stall (Food Cart plan, ₹399/month)</option></select></label>
      <label className="field">{kind === 'cart' ? 'Food cart name' : 'Restaurant or cafe name'}<input name="restaurant" required maxLength={80} placeholder={kind === 'cart' ? 'e.g. Raju Chaat Corner' : 'e.g. Midtown Cafe'} /></label>
      <div className="two">
        <label className="field">Your name<input name="name" required maxLength={80} autoComplete="name" /></label>
        <label className="field">City<input name="city" maxLength={60} autoComplete="address-level2" /></label>
      </div>
      <label className="field">Mobile number<input name="phone" type="tel" required maxLength={20} placeholder="+91" autoComplete="tel" /></label>
      <label className="field">Email<input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
      <label className="field">Password<input name="password" type="password" required minLength={8} placeholder="At least 8 characters" autoComplete="new-password" /></label>
      <p className="muted small" style={{ margin: 0 }}>We use your name, mobile and email only to run your Envedine account, bill you and give you support. Read the <a href="/privacy" target="_blank">Privacy notice</a> for your rights.</p>
      <label className="check"><input type="checkbox" name="agree" required /><span>I have read and agree to the <a href="/terms" target="_blank">Terms</a> and the <a href="/privacy" target="_blank">Privacy notice</a>.</span></label>
      <label className="check"><input type="checkbox" name="adult" required />I am 18 or older and allowed to sign up for this business.</label>
      <label className="check"><input type="checkbox" name="marketing" />Optional: send me tips and offers on WhatsApp or email. You can stop this any time.</label>
      <button className="btn btn-lime btn-block" disabled={busy}>{busy ? 'Creating your restaurant…' : 'Create account and start trial'}</button>
      <p className="msg err" role="alert">{err}</p>
    </form>
  );
}
