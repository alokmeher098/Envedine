'use client';
import { useState } from 'react';
import { COMPARE, OUTLET_DISCOUNT, PLANS, inr, type PlanId } from '@/lib/plans';
import { Check } from './Logo';

export default function Pricing() {
  const [yearly, setYearly] = useState(false);
  const [sel, setSel] = useState<string>((Object.keys(PLANS) as PlanId[]).find((k) => PLANS[k].popular) || 'growth');
  const [open, setOpen] = useState<Record<string, boolean>>({});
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
            <div key={id} className={'plan' + (sel === id ? ' popular' : '')} onClick={() => setSel(id)}>
              <div className="plan-top"><h3>{p.name}</h3>{p.popular && <span className="badge">Most popular</span>}{id === 'pro' && <span className="badge badge-ink">All features</span>}{id === 'cart' && <span className="badge badge-ink">One phone</span>}</div>
              <p className="muted" style={{ margin: '6px 0 0', fontSize: 15 }}>{p.desc}</p>
              <div className="price"><b>{inr(yearly ? p.yearly : p.monthly)}</b><span className="muted">{yearly ? '/ year' : '/ month'}</span></div>
              <p className="muted" style={{ margin: '0 0 20px', fontSize: 13 }}>{yearly ? `Save ${inr(p.monthly * 12 - p.yearly)} compared to monthly` : 'Billed monthly. Cancel any time.'}</p>
              <a href={`/signup?plan=${id}`} className={'btn btn-block ' + (sel === id ? 'btn-lime' : 'btn-line')}>Start free trial</a>
              <button type="button" className={'plan-more' + (open[id] ? ' on' : '')} aria-expanded={!!open[id]} aria-controls={'inc-' + id} onClick={() => setOpen((o) => ({ ...o, [id]: !o[id] }))}>
                <span>{p.lead === 'Includes' ? 'What’s included' : p.lead}</span>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </button>
              <div id={'inc-' + id} className={'plan-inc' + (open[id] ? ' on' : '')}><div><ul className="list">{p.items.map((t) => <li key={t}><Check />{t}</li>)}</ul></div></div>
            </div>
          );
        })}
      </div>
      <p className="center all-note outlet-note"><span><b>More than one outlet?</b> Manage every branch from one account with a combined dashboard and report. Your 2nd outlet onwards is <b>{OUTLET_DISCOUNT}% off</b> any plan.</span></p>
      <p className="center all-note"><Check /><span>Every higher plan includes <b>all</b> the features of the plans below it. <b>Pro has everything</b> in Starter and Growth, plus more.</span></p>
      <div className="compare">
        <h3 className="center">Compare plans</h3>
        <div className="compare-box" role="region" aria-label="Plan comparison" tabIndex={0}>
          <table>
            <thead><tr><th scope="col">Feature</th>{(Object.keys(PLANS) as PlanId[]).map((id) => <th key={id} scope="col" className={id === 'pro' ? 'pro' : ''}>{PLANS[id].name}</th>)}</tr></thead>
            <tbody>
              {COMPARE.map(([name, v]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  {v.map((x, i) => <td key={i} className={i === 2 ? 'pro' : ''}>{x === true ? <span className="yes" aria-label="Included"><Check /></span> : x === false ? <span className="no" aria-label="Not included">—</span> : <b>{x}</b>}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="center muted small" style={{ marginTop: 24 }}>Prices are per restaurant and exclude GST. Pay by UPI AutoPay, card or net banking, or by UPI QR. Guests’ UPI payments always go straight to you.</p>
    </>
  );
}
