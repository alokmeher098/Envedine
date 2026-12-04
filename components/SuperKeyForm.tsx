'use client';
import { useState } from 'react';

export default function SuperKeyForm({ configured }: { configured: boolean }) {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (!configured) return <p className="muted">The super-admin panel is locked. Set <b>SUPERADMIN_KEY</b> (at least 16 characters) on the server to use it.</p>;
  return (
    <form
      className="auth-form"
      style={{ maxWidth: 420 }}
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true); setErr('');
        const key = (e.currentTarget.elements.namedItem('key') as HTMLInputElement).value;
        const r = await fetch('/api/admin/unlock', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) });
        const d = await r.json().catch(() => ({}));
        if (r.ok) location.reload(); else { setErr(d.error || 'Could not unlock.'); setBusy(false); }
      }}
    >
      <label className="field">Super-admin key<input name="key" type="password" autoComplete="off" required /></label>
      <button className="btn btn-lime btn-block" disabled={busy}>{busy ? 'Checking…' : 'Unlock'}</button>
      <p className="msg err" role="alert">{err}</p>
    </form>
  );
}
