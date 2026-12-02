import { redirect } from 'next/navigation';
import AppHeader from '@/components/AppHeader';
import PrivacyClient from '@/components/PrivacyClient';
import { currentAccount } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { GRIEVANCE_DAYS, site } from '@/lib/site';

export const metadata = { title: 'Privacy and my data' };
export const dynamic = 'force-dynamic';

export default async function PrivacyPage() {
  const me = await currentAccount();
  if (!me) redirect('/login');
  const acc = await one<{ marketing_consent: boolean; consent_at: Date | null; privacy_version: string }>('select marketing_consent, consent_at, privacy_version from accounts where id = $1', [me.id]);
  const reqs = await q<{ id: string; kind: string; status: string; response: string; created_at: Date }>(
    'select id, kind, status, response, created_at from data_requests where account_id = $1 order by created_at desc limit 20', [me.id]);
  const d = (t: Date | null) => (t ? new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '–');
  return (
    <>
      <AppHeader name={me.name} superadmin={me.is_superadmin} />
      <main className="wrap app-main" style={{ maxWidth: 900 }}>
        <a href="/account" style={{ fontWeight: 600 }}>← Back to account</a>
        <h1 style={{ fontSize: 'clamp(28px, 4vw, 36px)', margin: 0 }}>Privacy and my data</h1>
        <p className="muted" style={{ margin: 0 }}>Your rights under India’s Digital Personal Data Protection Act, 2023. You agreed to our Privacy notice (version {acc?.privacy_version || '–'}) on {d(acc?.consent_at ?? null)}. <a href="/privacy">Read it again</a>.</p>
        <PrivacyClient name={me.name} phone={me.phone} email={me.email} marketing={!!acc?.marketing_consent} />
        <section className="card">
          <h2 style={{ fontSize: 20, margin: '0 0 6px' }}>Your requests</h2>
          <p className="muted small" style={{ marginTop: 0 }}>We reply within {GRIEVANCE_DAYS} days. Grievance Officer: {site.grievance.name || 'Envedine privacy team'}{site.grievance.email ? <> · <a href={`mailto:${site.grievance.email}`}>{site.grievance.email}</a></> : null}{site.grievance.phone ? ` · ${site.grievance.phone}` : ''}</p>
          <div className="table-box">
            <table className="t">
              <thead><tr><th>Date</th><th>Request</th><th>Status</th><th>Reply</th></tr></thead>
              <tbody>
                {reqs.length ? reqs.map((r) => (
                  <tr key={r.id}><td>{d(r.created_at)}</td><td>{r.kind}</td><td><span className={'tag ' + (r.status === 'done' ? 'paid' : r.status === 'open' ? 'pending' : 'rejected')}>{r.status}</span></td><td style={{ whiteSpace: 'normal' }}>{r.response}</td></tr>
                )) : <tr><td colSpan={4} className="muted">No requests yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  );
}
