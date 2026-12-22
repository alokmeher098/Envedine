'use client';
import { useState } from 'react';

export default function PasswordClient() {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    if (f.get('password') !== f.get('again')) { setMsg('The two new passwords are not the same.'); return; }
    setBusy(true); setMsg('');
    try {
      const r = await fetch('/api/account/password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ current: f.get('current'), password: f.get('password') }) });
      const d = await r.json().catch(() => ({}));
      setMsg(r.ok ? 'Password changed. All your other devices are logged out.' : d.error || 'Something went wrong.');
      if (r.ok) form.reset();
    } catch { setMsg('No internet. Please try again.'); }
    setBusy(false);
  }

  return (
    <div className="card" style={{ display: 'grid', gap: 14, maxWidth: 560 }}>
      <div>
        <h2 style={{ margin: '0 0 4px' }}>Change password</h2>
        <p className="muted" style={{ margin: 0 }}>This also logs out every other phone and computer. Do this if you lose a phone or think someone knows your password.</p>
      </div>
      <form className="auth-form" style={{ padding: 0, border: 0, boxShadow: 'none' }} onSubmit={save}>
        <label className="field">Current password<input name="current" type="password" required autoComplete="current-password" /></label>
        <label className="field">New password (at least 8 characters)<input name="password" type="password" required minLength={8} maxLength={200} autoComplete="new-password" /></label>
        <label className="field">New password again<input name="again" type="password" required minLength={8} maxLength={200} autoComplete="new-password" /></label>
        <button className="btn btn-lime" disabled={busy}>Change password</button>
      </form>
      {msg && <p className="msg" role="status" style={{ margin: 0 }}>{msg}</p>}
    </div>
  );
}
