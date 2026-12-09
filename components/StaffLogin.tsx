'use client';
import { useEffect, useState } from 'react';

const SCREENS: [string, string, string][] = [
  ['waiter.html', 'Waiter', 'Take orders at the table'],
  ['kitchen.html', 'Kitchen', 'See and cook new orders'],
  ['admin.html', 'Cashier / manager', 'Bills, POS and the admin screen'],
];

// Staff open their screen without the owner's account: restaurant code, then the screen's own PIN.
export default function StaffLogin() {
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  useEffect(() => { try { setCode(localStorage.getItem('ed-staff-code') || ''); } catch { /* private mode */ } }, []);

  async function open(page: string) {
    const c = code.trim().toLowerCase().replace(/^.*\/r\//, '').replace(/\/.*$/, '');
    if (!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(c)) { setErr('Please type the restaurant code the owner gave you.'); return; }
    setErr(''); setBusy(page);
    try {
      const r = await fetch(`/api/r/${c}/rpc/qm_public`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (r.status === 404) { setErr('No restaurant with this code. Please check it with the owner.'); setBusy(''); return; }
    } catch { setErr('No internet connection. Please try again.'); setBusy(''); return; }
    try { localStorage.setItem('ed-staff-code', c); } catch { /* private mode */ }
    location.href = `/r/${c}/${page}`;
  }

  return (
    <div className="card staff-card">
      <h1 style={{ fontSize: 28, margin: 0 }}>Staff login</h1>
      <p className="muted" style={{ margin: '6px 0 18px' }}>For waiters, chefs and cashiers. You do not need the owner&rsquo;s account: type the restaurant code, choose your screen, then enter your PIN.</p>
      <label className="field">Restaurant code
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. midtown-cafe" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      </label>
      <p className="muted small" style={{ margin: '6px 0 16px' }}>The owner finds it on their account page.</p>
      <div className="staff-screens">
        {SCREENS.map(([p, t, d]) => (
          <button key={p} type="button" className="card card-link staff-btn" onClick={() => open(p)} disabled={!!busy}>
            <b>{busy === p ? 'Opening…' : t}</b><span className="muted small">{d}</span>
          </button>
        ))}
      </div>
      <p className="muted small" style={{ margin: '16px 0 0' }}>Have your own staff login? <a href="/login">Log in</a> and open your screen without a PIN. New staff? <a href="/join">Join your team with the team code</a>.</p>
      {err && <p className="err" role="alert" style={{ color: '#b42318', margin: '12px 0 0' }}>{err}</p>}
    </div>
  );
}
