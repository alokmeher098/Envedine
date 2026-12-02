'use client';
import { useState } from 'react';

const STEPS = [
  { title: 'Guest scans the QR on the table', text: 'The menu opens in their phone browser with photos, prices and veg / non-veg marks. No app, no login.', img: '/img/guest-menu.jpg', phone: true },
  { title: 'Or the waiter takes the order', text: 'Waiters pick the table and dishes on their own phone and send it to the kitchen in one tap.', img: '/img/waiter.jpg', phone: true },
  { title: 'Kitchen accepts and sets the time', text: 'New orders beep on the kitchen phone or tablet. The chef taps how many minutes it will take.', img: '/img/kitchen.jpg', phone: true },
  { title: 'Guest watches a live timer', text: 'Like a delivery app: cooking, ready, served. Fewer “how long?” questions for your staff.', img: '/img/guest-timer.jpg', phone: true },
  { title: 'Bill with GST and UPI', text: 'One tap makes a GST bill with CGST and SGST. The guest pays by UPI straight to your account.', img: '/img/dashboard.jpg', phone: false },
  { title: 'Stock goes down by itself', text: 'Each dish has a recipe, so milk, paneer and rice go down as orders are cooked. Get alerts before you run out.', img: '/img/stock.jpg', phone: false },
];

export default function HowItWorks() {
  const [i, setI] = useState(0);
  const cur = STEPS[i];
  return (
    <div className="how">
      <div className="steps">
        {STEPS.map((s, n) => (
          <button key={n} type="button" className={'step' + (n === i ? ' on' : '')} onClick={() => setI(n)} aria-pressed={n === i}>
            <span className="n">{n + 1}</span>
            <span><b>{s.title}</b><span>{s.text}</span></span>
          </button>
        ))}
        <div className="step-nav">
          <button type="button" className="icon-btn" aria-label="Previous step" onClick={() => setI((i + STEPS.length - 1) % STEPS.length)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#17171C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
          </button>
          <button type="button" className="icon-btn dark-btn" aria-label="Next step" onClick={() => setI((i + 1) % STEPS.length)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        </div>
      </div>
      <div className="stage" aria-live="polite">
        {cur.phone
          ? <div className="phone"><img src={cur.img} alt={cur.title} /></div>
          : <div className="browser"><div className="bar"><i /><i /><i /></div><img src={cur.img} alt={cur.title} /></div>}
      </div>
    </div>
  );
}
