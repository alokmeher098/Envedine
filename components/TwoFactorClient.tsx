'use client';
import Script from 'next/script';
import { useEffect, useState } from 'react';

export default function TwoFactorClient({ enabled }: { enabled: boolean }) {
  const [on, setOn] = useState(enabled);
  const [setup, setSetup] = useState<{ secret: string; url: string } | null>(null);
  const [qr, setQr] = useState('');
  const [ready, setReady] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const w = window as unknown as { qrcode?: (t: number, l: string) => { addData(s: string): void; make(): void; createSvgTag(o: object): string } };
    if (!ready || !setup || !w.qrcode) return;
    const g = w.qrcode(0, 'M'); g.addData(setup.url); g.make();
    setQr(g.createSvgTag({ cellSize: 5, margin: 2, scalable: true }));
  }, [ready, setup]);

  async function call(action: string, code = '') {
    setBusy(true); setMsg('');
    const r = await fetch('/api/account/2fa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, code }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg(d.error || 'Something went wrong.'); return null; }
    return d;
  }
  const codeOf = (f: HTMLFormElement) => (f.elements.namedItem('code') as HTMLInputElement).value;

  return (
    <div className="card" style={{ display: 'grid', gap: 14, maxWidth: 560 }}>
      <Script src="/static/js/qrcode.js" onReady={() => setReady(true)} />
      <div>
        <h2 style={{ margin: '0 0 4px' }}>Two-step sign-in {on ? <span style={{ fontSize: 13, background: "#F2FCCF", color: "#3F5600", padding: "3px 10px", borderRadius: 999, verticalAlign: "middle" }}>On</span> : null}</h2>
        <p className="muted" style={{ margin: 0 }}>After your password, you also enter a 6-digit code from an authenticator app on your phone (Google Authenticator, Microsoft Authenticator…). Even if someone steals your password, they cannot get in.</p>
      </div>
      {!on && !setup && <button className="btn btn-lime" disabled={busy} onClick={async () => { const d = await call('start'); if (d) setSetup(d); }}>Turn on two-step sign-in</button>}
      {!on && setup && (
        <form className="auth-form" style={{ padding: 0, border: 0, boxShadow: 'none' }} onSubmit={async (e) => { e.preventDefault(); if (await call('enable', codeOf(e.currentTarget))) { setOn(true); setSetup(null); setMsg('Two-step sign-in is on.'); } }}>
          <p style={{ margin: 0 }}><b>1.</b> Open your authenticator app and scan this code:</p>
          <div style={{ width: 200, background: '#fff', padding: 8, borderRadius: 12 }} dangerouslySetInnerHTML={{ __html: qr }} role="img" aria-label="QR code for your authenticator app" />
          <p className="muted small" style={{ margin: 0 }}>Can’t scan? Type this key in the app: <code style={{ wordBreak: 'break-all' }}>{setup.secret}</code></p>
          <label className="field"><span><b>2.</b> Enter the 6-digit code the app shows</span><input name="code" inputMode="numeric" maxLength={7} required autoComplete="one-time-code" /></label>
          <button className="btn btn-lime" disabled={busy}>Confirm and turn on</button>
        </form>
      )}
      {on && (
        <form className="auth-form" style={{ padding: 0, border: 0, boxShadow: 'none' }} onSubmit={async (e) => { e.preventDefault(); if (await call('disable', codeOf(e.currentTarget))) { setOn(false); setMsg('Two-step sign-in is off.'); } }}>
          <label className="field">To turn it off, enter a code from your app<input name="code" inputMode="numeric" maxLength={7} required autoComplete="one-time-code" /></label>
          <button className="btn btn-line" disabled={busy}>Turn off</button>
        </form>
      )}
      {msg && <p className="msg" role="status" style={{ margin: 0 }}>{msg}</p>}
    </div>
  );
}
