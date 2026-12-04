'use client';
import { useState } from 'react';

type M = '' | 'email' | 'sms';

export default function TwoFactorClient({ method, email, phone, sms }: { method: M; email: string; phone: string; sms: boolean }) {
  const [on, setOn] = useState<M>(method);
  const [pick, setPick] = useState<'email' | 'sms'>('email');
  const [sentTo, setSentTo] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function call(body: Record<string, string>) {
    setBusy(true); setMsg('');
    const r = await fetch('/api/account/2fa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg(d.error || 'Something went wrong.'); return null; }
    return d;
  }
  const codeOf = (f: HTMLFormElement) => (f.elements.namedItem('code') as HTMLInputElement).value;
  const label = (m: M) => (m === 'sms' ? 'SMS to your phone' : 'Email');
  const plain = { padding: 0, border: 0, boxShadow: 'none' } as const;

  return (
    <div className="card" style={{ display: 'grid', gap: 14, maxWidth: 560 }}>
      <div>
        <h2 style={{ margin: '0 0 4px' }}>Two-step sign-in {on ? <span style={{ fontSize: 13, background: '#F2FCCF', color: '#3F5600', padding: '3px 10px', borderRadius: 999, verticalAlign: 'middle' }}>On · {label(on)}</span> : null}</h2>
        <p className="muted" style={{ margin: 0 }}>After your password, we send a 6-digit code to your email or phone. Even if someone steals your password, they cannot get in without it. No app needed.</p>
      </div>

      {!on && !sentTo && (
        <div style={{ display: 'grid', gap: 10 }}>
          <b>Where should we send your code?</b>
          <label className="check" style={{ display: 'flex', gap: 10 }}><input type="radio" name="m" checked={pick === 'email'} onChange={() => setPick('email')} /> Email · {email}</label>
          {sms && <label className="check" style={{ display: 'flex', gap: 10 }}><input type="radio" name="m" checked={pick === 'sms'} onChange={() => setPick('sms')} /> SMS · {phone || 'no phone number on your account'}</label>}
          <button className="btn btn-lime" disabled={busy} onClick={async () => { const d = await call({ action: 'send', method: pick }); if (d) setSentTo(d.sentTo); }}>Send me a code</button>
        </div>
      )}

      {!on && sentTo && (
        <form className="auth-form" style={plain} onSubmit={async (e) => { e.preventDefault(); const d = await call({ action: 'enable', code: codeOf(e.currentTarget) }); if (d) { setOn(d.method); setSentTo(''); setMsg('Two-step sign-in is on.'); } }}>
          <p style={{ margin: 0 }}>We sent a code to <b>{sentTo}</b>.</p>
          <label className="field">6-digit code<input name="code" inputMode="numeric" maxLength={7} required autoComplete="one-time-code" autoFocus /></label>
          <button className="btn btn-lime" disabled={busy}>Confirm and turn on</button>
          <button type="button" className="btn btn-line btn-sm" onClick={() => setSentTo('')}>Change / send again</button>
        </form>
      )}

      {on && !sentTo && <button className="btn btn-line" disabled={busy} onClick={async () => { const d = await call({ action: 'send' }); if (d) setSentTo(d.sentTo); }}>Turn off two-step sign-in</button>}
      {on && sentTo && (
        <form className="auth-form" style={plain} onSubmit={async (e) => { e.preventDefault(); const d = await call({ action: 'disable', code: codeOf(e.currentTarget) }); if (d) { setOn(''); setSentTo(''); setMsg('Two-step sign-in is off.'); } }}>
          <p style={{ margin: 0 }}>To turn it off, enter the code we sent to <b>{sentTo}</b>.</p>
          <label className="field">6-digit code<input name="code" inputMode="numeric" maxLength={7} required autoComplete="one-time-code" autoFocus /></label>
          <button className="btn btn-line" disabled={busy}>Turn off</button>
        </form>
      )}
      {msg && <p className="msg" role="status" style={{ margin: 0 }}>{msg}</p>}
    </div>
  );
}
