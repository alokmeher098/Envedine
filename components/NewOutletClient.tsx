'use client';
import { useState } from 'react';

type Props = { outlets: { slug: string; name: string }[]; discount: number };

export default function NewOutletClient({ outlets, discount }: Props) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget, v = (n: string) => (f.elements.namedItem(n) as HTMLInputElement | HTMLSelectElement).value;
    setBusy(true); setMsg('');
    const r = await fetch('/api/account/outlets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: v('name'), city: v('city'), copyFrom: v('copy') }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setBusy(false); setMsg(d.error || 'Could not add the outlet.'); return; }
    window.location.href = d.redirect;
  }

  return (
    <form className="card" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 560 }}>
      <label className="field">Outlet name<input name="name" required maxLength={80} placeholder="e.g. Midtown Cafe, Saheed Nagar" autoFocus /></label>
      <label className="field">City or area<input name="city" maxLength={60} placeholder="e.g. Bhubaneswar" /></label>
      <label className="field">Start with
        <select name="copy" defaultValue={outlets[0]?.slug || ''}>
          <option value="">An empty menu</option>
          {outlets.map((o) => <option key={o.slug} value={o.slug}>A copy of the menu and look of {o.name}</option>)}
        </select>
      </label>
      <p className="muted small" style={{ margin: 0 }}>
        Copying brings the dishes, prices, photos, half plates, logo, colour, GST rate and bill footer. Each outlet keeps its own tables, staff PINs,
        stock, bills and reports. Add the outlet’s own GSTIN, FSSAI, address and UPI ID in its Admin → Settings.
      </p>
      <p className="small" style={{ margin: 0 }}>The new outlet starts with a free trial. After that it is <b>{discount}% off</b> any plan, because it is not your first outlet.</p>
      <div className="msg err" role="alert">{msg}</div>
      <button className="btn btn-dark" disabled={busy}>{busy ? 'Adding…' : 'Add outlet'}</button>
    </form>
  );
}
