'use client';
import { useState } from 'react';

export default function AdminButton({ body, children, className, style, confirm: ask, prompt }: {
  body: Record<string, string>; children: React.ReactNode; className?: string; style?: React.CSSProperties; confirm?: string; prompt?: string;
}) {
  const [busy, setBusy] = useState(false);
  async function go() {
    if (ask && !window.confirm(ask)) return;
    if (prompt) { const note = window.prompt(prompt); if (note === null) return; body = { ...body, note }; }
    setBusy(true);
    const r = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { alert(d.error || 'Could not save.'); setBusy(false); return; }
    window.location.reload();
  }
  return <button type="button" className={className} style={style} disabled={busy} onClick={go}>{busy ? '…' : children}</button>;
}
