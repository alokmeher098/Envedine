'use client';
import { useEffect, useState } from 'react';

type Req = { id: string; status: string; name: string; email: string; phone: string; panels: string[] | null; active: boolean | null };
const LABEL: Record<string, string> = { waiter: 'Waiter', kitchen: 'Kitchen (chef)', cashier: 'Cashier', manager: 'Manager' };

// Owner: team code to share, requests to approve with a role, staff who joined with their own login.
export default function TeamClient({ outlet, code, joinUrl, roles, list, max, used }: { outlet: string; code: string; joinUrl: string; roles: string[]; list: Req[]; max: number; used: number }) {
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [pick, setPick] = useState<Record<string, string>>({});
  async function act(action: string, id = '', role = '') {
    if ((action === 'remove' || action === 'newcode') && !confirm(action === 'remove' ? 'Remove this person from your team? They lose access at once.' : 'Make a new team code? The old code stops working for new requests.')) return;
    setBusy(action + id); setErr('');
    const r = await fetch('/api/account/team', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ outlet, action, id, role }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(d.error || 'Something went wrong.'); setBusy(''); return; }
    location.reload();
  }
  const pending = list.filter((x) => x.status === 'pending'), active = list.filter((x) => x.status === 'active');
  // Use the address this page is open on, so the link always works even if APP_URL is set wrong.
  const [link, setLink] = useState(joinUrl);
  useEffect(() => { setLink(`${location.origin}/join?code=${code}`); }, [code]);
  const share = `Join our restaurant on Envedine: ${link}`;
  return (
    <section className="card team-card">
      <div className="team-head">
        <div>
          <h2 style={{ fontSize: 20, margin: 0 }}>Your team</h2>
          <p className="muted small" style={{ margin: '4px 0 0' }}>Staff join with this code using their own login. You approve them and choose their role. {max > 0 ? `${used} of ${max} team places used on your plan.` : `${used} team members · unlimited on your plan.`}</p>
        </div>
        <div className="team-code"><span className="muted small">Team code</span><b>{code}</b></div>
      </div>
      <div className="team-actions">
        <a className="btn btn-dark btn-sm" href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noopener">Share on WhatsApp</a>
        <button type="button" className="btn btn-line btn-sm" onClick={() => { navigator.clipboard?.writeText(link); setErr('Join link copied.'); }}>Copy join link</button>
        <button type="button" className="btn btn-line btn-sm" disabled={!!busy} onClick={() => act('newcode')}>New code</button>
      </div>
      {pending.length > 0 && <h3 className="team-sub">Waiting for you ({pending.length})</h3>}
      {pending.map((x) => (
        <div key={x.id} className="team-row">
          <div className="team-who"><b>{x.name}</b><span className="muted small">{x.phone} · {x.email}</span></div>
          <select aria-label={`Role for ${x.name}`} value={pick[x.id] || roles[0]} onChange={(e) => setPick({ ...pick, [x.id]: e.target.value })}>
            {roles.map((r) => <option key={r} value={r}>{LABEL[r]}</option>)}
          </select>
          <button type="button" className="btn btn-lime btn-sm" disabled={!!busy} onClick={() => act('approve', x.id, pick[x.id] || roles[0])}>Approve</button>
          <button type="button" className="btn btn-line btn-sm" disabled={!!busy} onClick={() => act('reject', x.id)}>Reject</button>
        </div>
      ))}
      {active.length > 0 && <h3 className="team-sub">Joined with their own login</h3>}
      {active.map((x) => {
        const role = x.panels?.[0] || '';
        return (
          <div key={x.id} className="team-row">
            <div className="team-who"><b>{x.name}</b><span className="muted small">{x.panels ? (x.active ? '' : 'Paused · ') + (LABEL[role] || role) : 'Removed in the Team tab'}</span></div>
            <select aria-label={`Role for ${x.name}`} value={pick[x.id] || role} onChange={(e) => { setPick({ ...pick, [x.id]: e.target.value }); act('approve', x.id, e.target.value); }}>
              {roles.map((r) => <option key={r} value={r}>{LABEL[r]}</option>)}
            </select>
            <button type="button" className="btn btn-line btn-sm" disabled={!!busy} onClick={() => act('remove', x.id)}>Remove</button>
          </div>
        );
      })}
      {!list.length && <p className="muted small" style={{ margin: '12px 0 0' }}>No one has joined yet. Share the code with your staff.</p>}
      {err && <p className="small" role="status" style={{ margin: '10px 0 0', color: err.endsWith('copied.') ? 'var(--olive-2)' : '#b42318' }}>{err}</p>}
    </section>
  );
}
