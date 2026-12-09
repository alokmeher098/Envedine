'use client';
import { useEffect, useState } from 'react';
import Script from 'next/script';
import { PLANS, inr, price, type Billing, type PlanId } from '@/lib/plans';

declare global {
  interface Window { qrcode?: (t: number, l: string) => { addData(s: string): void; make(): void; createSvgTag(o: { cellSize: number; margin: number; scalable: boolean }): string } }
}

type Props = { current: { plan: PlanId; billing: Billing; state: string }; restaurant: string; outlet: string; extra: boolean; upiId: string; upiName: string; hasPending: boolean };

export default function BillingClient({ current, restaurant, outlet, extra, upiId, upiName, hasPending }: Props) {
  const [plan, setPlan] = useState<PlanId>(current.plan);
  const [billing, setBilling] = useState<Billing>(current.billing);
  const [qr, setQr] = useState('');
  const [ready, setReady] = useState(false);
  const [utr, setUtr] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const amount = price(plan, billing, extra);
  const note = `Envedine ${PLANS[plan].name} ${billing} - ${restaurant}`.slice(0, 60);
  const upiLink = upiId ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(upiName)}&am=${amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(note)}` : '';

  useEffect(() => {
    if (!ready || !upiLink || !window.qrcode) return;
    const q = window.qrcode(0, 'M'); q.addData(upiLink); q.make();
    setQr(q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }));
  }, [ready, upiLink]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const r = await fetch('/api/billing/upi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan, billing, utr, outlet }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Could not send. Please try again.');
      setMsg({ ok: true, text: 'Thank you! We are checking your payment. Your plan updates as soon as it is approved.' });
      setTimeout(() => window.location.reload(), 1800);
    } catch (x) {
      setMsg({ ok: false, text: (x as Error).message });
      setBusy(false);
    }
  }

  return (
    <div className="row2" style={{ alignItems: 'flex-start' }}>
      <Script src="/static/js/qrcode.js" onReady={() => setReady(true)} />
      <section className="card" style={{ flex: '1.5 1 480px' }}>
        <h2 style={{ fontSize: 22, margin: '0 0 14px' }}>1. Choose your plan</h2>
        <div className="plan-pick" role="radiogroup" aria-label="Plan">
          {(Object.keys(PLANS) as PlanId[]).map((id) => (
            <button key={id} type="button" role="radio" aria-checked={plan === id} className={'opt' + (plan === id ? ' on' : '')} onClick={() => setPlan(id)}>
              <b>{PLANS[id].name}</b><span className="small">{inr(price(id, billing, extra))} / {billing === 'yearly' ? 'year' : 'month'}</span>
            </button>
          ))}
        </div>
        <div className="toggle" role="tablist" aria-label="Billing period" style={{ margin: '14px 0 28px' }}>
          <button type="button" role="tab" aria-selected={billing === 'monthly'} className={billing === 'monthly' ? 'on' : ''} onClick={() => setBilling('monthly')}>Monthly</button>
          <button type="button" role="tab" aria-selected={billing === 'yearly'} className={billing === 'yearly' ? 'on' : ''} onClick={() => setBilling('yearly')}>Yearly · 2 months free</button>
        </div>

        <h2 style={{ fontSize: 22, margin: '0 0 10px' }}>2. Pay by UPI</h2>
        {hasPending ? (
          <p className="banner good" style={{ margin: 0 }}>We are checking your last payment. You can pay again once it is approved.</p>
        ) : !upiId ? (
          <p className="muted">Online payment is being set up. Please contact us to pay.</p>
        ) : (
          <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <div>
              <div className="qr" dangerouslySetInnerHTML={{ __html: qr }} aria-label={`UPI QR code to pay ${inr(amount)}`} role="img" />
              <a href={upiLink} className="btn btn-lime btn-block" style={{ marginTop: 10 }}>Pay {inr(amount)} with UPI app</a>
            </div>
            <form onSubmit={submit} style={{ flex: '1 1 240px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <ol style={{ margin: 0, paddingLeft: 20, color: 'var(--text-2)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <li>Scan the QR (or tap the button on your phone) and pay <b>{inr(amount)}</b> to <b>{upiId}</b></li>
                <li>Copy the 12-digit UTR / reference number from your UPI app</li>
                <li>Paste it below. We activate your plan after checking</li>
              </ol>
              <label className="field">UTR / reference number<input value={utr} onChange={(e) => setUtr(e.target.value)} inputMode="numeric" required minLength={10} maxLength={22} /></label>
              <button className="btn btn-dark" disabled={busy}>{busy ? 'Sending…' : 'I have paid'}</button>
              {msg && <p className={'msg ' + (msg.ok ? 'ok' : 'err')} role="status" style={{ margin: 0 }}>{msg.text}</p>}
            </form>
          </div>
        )}
        <p className="muted small" style={{ marginBottom: 0, marginTop: 20 }}>Auto-pay every month by UPI AutoPay or card (Razorpay) is coming soon.</p>
      </section>
      <section className="card dark" style={{ flex: '1 1 300px', border: 0 }}>
        <p className="eyebrow">Your choice</p>
        <h2 style={{ fontSize: 26, margin: '0 0 4px' }}>Envedine {PLANS[plan].name}</h2>
        <p style={{ margin: '0 0 14px', color: '#c9c3ba' }}>{restaurant}</p>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}><b style={{ fontFamily: 'var(--display)', fontSize: 44 }}>{inr(amount)}</b><span style={{ color: '#c9c3ba' }}>/ {billing === 'yearly' ? 'year' : 'month'}</span></div>
        <p style={{ color: 'var(--lime)', margin: '8px 0 0', fontSize: 14 }}>{billing === 'yearly' ? `You save ${inr(PLANS[plan].monthly * 12 - PLANS[plan].yearly)} a year` : 'Pay yearly to get 2 months free'}</p>
        <ul className="list" style={{ marginTop: 18, color: '#e4ded6' }}>{PLANS[plan].items.slice(0, 5).map((t) => <li key={t}>• {t}</li>)}</ul>
      </section>
    </div>
  );
}
