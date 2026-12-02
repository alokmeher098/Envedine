'use client';
import { useState } from 'react';
import { PLANS, inr, type PlanId } from '@/lib/plans';
import { Check } from './Logo';

export default function Pricing() {
  const [yearly, setYearly] = useState(false);
  return (
    <>
      <div className="center">
        <div className="toggle" role="tablist" aria-label="Billing period">
          <button type="button" role="tab" aria-selected={!yearly} className={yearly ? '' : 'on'} onClick={() => setYearly(false)}>Monthly</button>
          <button type="button" role="tab" aria-selected={yearly} className={yearly ? 'on' : ''} onClick={() => setYearly(true)}>Yearly · 2 months free</button>
        </div>
      </div>
      <div className="plans">
        {(Object.keys(PLANS) as PlanId[]).map((id) => {
          const p = PLANS[id];
          return (
            <div key={id} className={'plan' + (p.popular ? ' popular' : '')}>
              <div className="plan-top"><h3>{p.name}</h3>{p.popular && <span className="badge">Most popular</span>}</div>
              <p className="muted" style={{ margin: '6px 0 0', fontSize: 15 }}>{p.desc}</p>
              <div className="price"><b>{inr(yearly ? p.yearly : p.monthly)}</b><span className="muted">{yearly ? '/ year' : '/ month'}</span></div>
              <p className="muted" style={{ margin: '0 0 20px', fontSize: 13 }}>{yearly ? `Save ${inr(p.monthly * 12 - p.yearly)} compared to monthly` : 'Billed monthly. Cancel any time.'}</p>
              <a href={`/signup?plan=${id}`} className={'btn btn-block ' + (p.popular ? 'btn-lime' : 'btn-line')}>Start free trial</a>
              <p style={{ margin: '22px 0 10px', fontWeight: 700, fontSize: 14 }}>{p.lead}</p>
              <ul className="list">{p.items.map((t) => <li key={t}><Check />{t}</li>)}</ul>
            </div>
          );
        })}
      </div>
      <p className="center muted small" style={{ marginTop: 24 }}>Prices are per restaurant and exclude GST. Pay by UPI AutoPay, card or net banking, or by UPI QR. Guests’ UPI payments always go straight to you.</p>
    </>
  );
}
