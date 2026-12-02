'use client';
import { useState } from 'react';

async function post(body: Record<string, unknown>) {
  const r = await fetch('/api/account/privacy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Could not save. Please try again.');
  return d as { message?: string; redirect?: string };
}

function Msg({ m }: { m: { ok: boolean; t: string } | null }) {
  return m ? <p className={'msg ' + (m.ok ? 'ok' : 'err')} role="status" style={{ margin: 0 }}>{m.t}</p> : null;
}

export default function PrivacyClient({ name, phone, email, marketing }: { name: string; phone: string; email: string; marketing: boolean }) {
  const [m1, setM1] = useState<{ ok: boolean; t: string } | null>(null);
  const [m2, setM2] = useState<{ ok: boolean; t: string } | null>(null);
  const [m3, setM3] = useState<{ ok: boolean; t: string } | null>(null);
  const [m4, setM4] = useState<{ ok: boolean; t: string } | null>(null);
  const [mk, setMk] = useState(marketing);
  const run = (set: (v: { ok: boolean; t: string }) => void, body: Record<string, unknown>, after?: () => void) =>
    post(body).then((d) => { set({ ok: true, t: d.message || 'Done.' }); after?.(); if (d.redirect) window.location.href = d.redirect; }, (e) => set({ ok: false, t: e.message }));

  return (
    <>
      <section className="card">
        <h2 style={{ fontSize: 20, margin: '0 0 6px' }}>1. See and download your data</h2>
        <p className="muted small" style={{ marginTop: 0 }}>One file with your account, payments, requests and all your restaurant data (menu, orders, bills, stock, staff).</p>
        <a href="/api/account/export" className="btn btn-dark btn-sm">Download my data (JSON)</a>
      </section>

      <section className="card">
        <h2 style={{ fontSize: 20, margin: '0 0 12px' }}>2. Correct your details</h2>
        <form className="two" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(setM1, { action: 'update', name: f.get('name'), phone: f.get('phone') }); }}>
          <label className="field">Name<input name="name" defaultValue={name} required maxLength={80} /></label>
          <label className="field">Mobile<input name="phone" defaultValue={phone} required maxLength={20} type="tel" /></label>
          <p className="muted small" style={{ margin: 0 }}>Email: {email} (to change it, send a request below)</p>
          <div><button className="btn btn-line btn-sm">Save</button></div>
        </form>
        <Msg m={m1} />
      </section>

      <section className="card">
        <h2 style={{ fontSize: 20, margin: '0 0 6px' }}>3. Optional messages</h2>
        <label className="check" style={{ fontSize: 15 }}>
          <input type="checkbox" checked={mk} onChange={(e) => { const on = e.target.checked; setMk(on); run(setM2, { action: 'marketing', on }); }} />
          Send me tips and offers on WhatsApp or email
        </label>
        <p className="muted small" style={{ marginBottom: 0 }}>Messages about your account, payments and security are always sent; they are needed to run the service.</p>
        <Msg m={m2} />
      </section>

      <section className="card">
        <h2 style={{ fontSize: 20, margin: '0 0 12px' }}>4. Ask a question, make a request or complain</h2>
        <form style={{ display: 'grid', gap: 12 }} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(setM3, { action: 'request', kind: f.get('kind'), details: f.get('details') }, () => (e.target as HTMLFormElement).reset()); }}>
          <label className="field">What do you need?
            <select name="kind" required defaultValue="">
              <option value="" disabled>Choose…</option>
              <option value="access">A summary of my data and who it was shared with</option>
              <option value="correction">Correct or complete my data</option>
              <option value="erasure">Erase some of my data</option>
              <option value="withdraw">Withdraw my consent</option>
              <option value="nominate">Nominate a person to act for me (death or incapacity)</option>
              <option value="grievance">Complaint (grievance)</option>
            </select>
          </label>
          <label className="field">Details<textarea name="details" rows={3} required maxLength={2000} /></label>
          <div><button className="btn btn-line btn-sm">Send to Grievance Officer</button></div>
        </form>
        <Msg m={m3} />
        <p className="muted small" style={{ marginBottom: 0 }}>If you are not happy with our reply, you can complain to the Data Protection Board of India.</p>
      </section>

      <section className="card" style={{ borderColor: '#f3b8b0' }}>
        <h2 style={{ fontSize: 20, margin: '0 0 6px', color: 'var(--bad)' }}>5. Delete my account and all data</h2>
        <p className="muted small" style={{ marginTop: 0 }}>This deletes your restaurant’s menu, orders, bills, stock, staff and your login for ever, and stops your menu. Download your data first. Payment records are kept without your name, as tax law requires.</p>
        <form className="two" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); if (!window.confirm('Delete everything for ever?')) return; run(setM4, { action: 'delete', confirm: f.get('confirm'), password: f.get('password') }); }}>
          <label className="field">Type DELETE<input name="confirm" required autoComplete="off" /></label>
          <label className="field">Your password<input name="password" type="password" required autoComplete="current-password" /></label>
          <div><button className="btn btn-sm" style={{ background: 'var(--bad)', color: '#fff' }}>Delete for ever</button></div>
        </form>
        <Msg m={m4} />
      </section>
    </>
  );
}
