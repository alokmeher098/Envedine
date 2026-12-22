import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import HowItWorks from '@/components/HowItWorks';
import Pricing from '@/components/Pricing';
import ContactForm from '@/components/ContactForm';
import { Check } from '@/components/Logo';
import { currentAccount } from '@/lib/auth';
import { site } from '@/lib/site';

export const dynamic = 'force-dynamic';

const ALL = 'All plans', UP = 'Starter, Growth, Pro', GP = 'Growth and Pro';
// [title, text, icon path, which plans include it]
const FEATURES: [string, string, string, string][] = [
  ['Food Cart mode', 'One QR on your cart. Guests pay first by UPI or cash, get a token number on their phone and a beep when the food is ready.', 'M3 4h2l2.4 11h11L21 7H6.2M9 20h.01M18 20h.01', 'Food Cart'],
  ['QR menu with photos', 'Your menu, prices and photos on every table. Mark a dish sold out and guests see it instantly.', 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2M18 14h2v2M14 18h2v2h4', ALL],
  ['Live order tracking', 'Guests see placed, cooking, ready and served, with a countdown timer.', 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', ALL],
  ['Group orders', 'Friends at one table order from their own phones with a shared code, see who ordered what and get one bill.', 'M9 11a3.4 3.4 0 1 0 0-6.8A3.4 3.4 0 0 0 9 11M2.8 19.6c.6-3.4 3.2-5.4 6.2-5.4s5.6 2 6.2 5.4M16 4.6a3.4 3.4 0 0 1 0 6M18 14.6c1.8.8 3 2.6 3.2 5', UP],
  ['Kitchen screen', 'Orders beep on any phone or tablet. Accept, add time, mark ready.', 'M6 13h12M6 13a6 6 0 0 1 12 0M4 17h16M12 4v3', ALL],
  ['Waiter ordering', 'Waiters take orders on their phone and get a beep when food is ready.', 'M7 3h10v18H7zM11 18h2', GP],
  ['GST bills and UPI', 'CGST, SGST, discount and round-off. Print, or let the guest pay by UPI.', 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', UP],
  ['Stock with recipes', 'Stock goes down as dishes are cooked. Alerts when an item runs low.', 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10', GP],
  ['Expenses and profit', 'Add rent, vendor and sabzi bills. See profit for the day or month.', 'M4 19V5M4 19h16M8 15l4-4 3 3 5-6', GP],
  ['Staff attendance', 'Mark present, half day or leave. Monthly days worked per person.', 'M16 11a4 4 0 1 0-8 0M4 21a8 8 0 0 1 16 0', GP],
  ['POS billing and KOT', 'A fast counter screen on the Cashier panel for dine-in and takeaway: tap dishes, print the KOT, then print the GST bill on any 80 mm printer. Split bills by items or equally.', 'M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z', UP],
  ['Customer feedback', 'After their meal guests rate the food and service and leave a comment. See your average rating and every review.', 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM8 9h8M8 13h5', ALL],
  ['Today’s special', 'Tap a star on any dish and it shows first on the guest menu, then turns off by itself at midnight. Growth and Pro.', 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z', GP],
  ['Loyalty points', 'Guests earn a point each visit with their mobile number. At the number you set, your offer unlocks, like 10% off.', 'M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H8a2.5 2.5 0 1 1 0-5c3 0 4 5 4 5zM12 7h4a2.5 2.5 0 1 0 0-5c-3 0-4 5-4 5z', 'Pro'],
  ['Many outlets, one account', 'Add every branch to one account. See sales, orders and ratings of all outlets on one screen, with a combined report. 2nd outlet onwards 10% off.', 'M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6', ALL],
  ['Your team, your rules', 'Each person gets their own PIN. Starter has one cashier-manager login; on Growth and Pro you choose what each person opens: kitchen, waiter, cashier or manager.', 'M6 11h12v10H6zM9 11V8a3 3 0 0 1 6 0v3', ALL],
];

const FAQ: [string, string][] = [
  ['Do my guests need to install an app?', 'No. They scan the QR code and the menu opens in their phone browser. Staff use the browser too.'],
  ['What do I need to start?', 'A smartphone or tablet for the kitchen, internet (Wi-Fi or mobile data) and your menu. You print the QR codes for each table from your account.'],
  ['Does the money from guests come to me?', 'Yes. UPI payments go straight to your own UPI ID. Envedine never touches your money and takes no commission.'],
  ['I have more than one restaurant. Can I manage them together?', 'Yes. Add every outlet to the same account. You see today’s sales, orders, unpaid bills, low stock and ratings of all outlets on one screen, and a combined report with Excel download. Each outlet keeps its own menu, staff, stock and GST details. Your first outlet pays the normal price and every other outlet is 10% off.'],
  ['Which plan should I choose?', 'Food Cart (₹399) is for a cart or stall run on one phone: guests pay first and get a token. Starter is enough for a cafe that wants QR ordering and GST bills. Choose Growth if you have waiters, want stock and profit tracking, or want to give staff cashier, waiter or manager access. Growth also adds Today’s special. Pro adds loyalty points for your regular guests, and we set everything up for you online: we enter your menu, design your QR table cards and help your staff on a video call.'],
  ['How do loyalty points work?', 'On the Pro plan, the cashier types the guest’s mobile number when making the bill. Each paid visit gives 1 point. When the guest reaches the number of points you choose, your reward (for example 10% off or a free dessert) unlocks and is applied on the bill with one tap.'],
  ['Can guests give feedback?', 'Yes, on every plan. After the food is served, guests rate the food and service from 1 to 5 stars and can leave a comment. You see the ratings and comments in your Feedback tab.'],
  ['If I choose Pro, do I get all the features of the other plans?', 'Yes. Pro includes every feature in Starter and Growth, plus loyalty points and our online setup help. Growth includes everything in Starter. A higher plan never leaves out a feature from a lower plan. See “Compare plans” above for the full list.'],
  ['Can I change my plan later?', 'Yes. Choose a different plan when you renew from your account.'],
  ['What happens after the 14-day trial?', 'Choose a plan, from ₹399 per month, to keep using it. If you do not pay, your menu pauses after a 3-day grace period. Your data stays safe and everything works again as soon as you pay.'],
  ['Can I cancel any time?', 'Yes. There is no lock-in. You can download your bills and reports as Excel at any time.'],
  ['Is my data safe?', 'Each restaurant has its own separate database area, every staff login has its own PIN, and the server checks every action.'],
];

export default async function Home() {
  const me = await currentAccount();
  return (
    <>
      <SiteHeader loggedIn={!!me} />
      <main>
        <section className="wrap hero" id="top">
          <div className="hero-text">
            <span className="pill">QR menu · Orders · Billing · Stock</span>
            <h1>Every order, straight to the kitchen.</h1>
            <p className="lead">Guests scan the QR on the table and order from their own phone, then pay by UPI at the end of the meal. Your kitchen sees the order instantly. You see sales, stock and profit in one place. Run a food cart? On the Food Cart plan guests pay first, then the food is cooked.</p>
            <div className="actions">
              <a href="/signup" className="btn btn-lime">Start 14-day free trial</a>
              <a href="/demo" className="btn btn-line">Try the live demo</a>
            </div>
            <div className="ticks">
              <span><Check size={16} />No app to download</span>
              <span><Check size={16} />Works on any phone</span>
              <span><Check size={16} />GST bills with UPI</span>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="phone p1"><img src="/img/guest-menu.jpg" alt="" /></div>
            <div className="phone p2"><img src="/img/guest-timer.jpg" alt="" /></div>
            <div className="toast-card"><span className="tick-dot"><Check size={18} /></span><span><b style={{ display: 'block', fontSize: 14 }}>Order #7 accepted</b><span className="muted" style={{ fontSize: 13 }}>Table 5 · ready in 15 min</span></span></div>
          </div>
        </section>

        <section className="dark">
          <div className="wrap facts">
            <div><b>Ready in a day</b><span>Add your menu, print QR codes, start</span></div>
            <div><b>No new hardware</b><span>Use the phones you already have</span></div>
            <div><b>UPI straight to you</b><span>Guests pay your UPI ID, no commission</span></div>
            <div><b>Plans from ₹399</b><span>Per month. Start free, upgrade as you grow</span></div>
          </div>
        </section>

        <section className="wrap section" id="how">
          <p className="eyebrow">How it works</p>
          <h2 className="h2" style={{ maxWidth: '16em', marginBottom: 40 }}>From the table to the kitchen to the bill, in six steps.</h2>
          <HowItWorks />
        </section>

        <section className="white" id="features">
          <div className="wrap section">
            <p className="eyebrow">Features</p>
            <h2 className="h2" style={{ maxWidth: '18em', marginBottom: 44 }}>One system for the whole restaurant, from the table to the accounts.</h2>
            <div className="grid-auto">
              {FEATURES.map(([t, d, icon, plan]) => (
                <div key={t} className="feature">
                  <span className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--olive-2)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon} /></svg></span>
                  <h3>{t}</h3><p>{d}</p><span className="plan-tag">{plan}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="dark">
          <div className="wrap section showcase">
            <div>
              <p className="eyebrow">For the owner</p>
              <h2 className="h2" style={{ fontSize: 'clamp(28px, 4.6vw, 40px)', marginBottom: 20 }}>Know your sales, expenses and profit every day.</h2>
              <ul className="checklist">
                {['Today’s sales, expenses and profit on one screen', 'Cash, UPI and card collection for the day closing', 'Low-stock alerts before milk or paneer runs out', 'Monthly report and Excel download for your accountant'].map((t) => <li key={t}><Check color="var(--lime)" size={20} />{t}</li>)}
              </ul>
              <p style={{ margin: '16px 0 0', fontSize: 14, color: '#bdb9b2' }}>Expenses, profit, stock and monthly reports come with Growth and Pro.</p>
            </div>
            <div className="shot"><img src="/img/dashboard.jpg" alt="Envedine owner dashboard with sales, expenses and profit" /></div>
          </div>
        </section>

        <section className="wrap section" id="pricing">
          <div className="center" style={{ marginBottom: 24 }}>
            <p className="eyebrow">Pricing</p>
            <h2 className="h2">Simple plans for every restaurant</h2>
            <p className="muted" style={{ margin: 0, fontSize: 17 }}>14 days free, no card needed. Restaurants try every Growth feature; food carts try the Food Cart plan.</p>
          </div>
          <Pricing />
        </section>

        <section className="white" id="faq">
          <div className="wrap section faq" style={{ maxWidth: 820 }}>
            <h2 className="h2" style={{ fontSize: 'clamp(28px, 4.6vw, 40px)', marginBottom: 28 }}>Questions owners ask</h2>
            {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
          </div>
        </section>

        <section className="wrap section" id="contact" style={{ display: 'flex', flexWrap: 'wrap', gap: 48 }}>
          <div style={{ flex: '1 1 340px' }}>
            <p className="eyebrow">Talk to us</p>
            <h2 className="h2" style={{ fontSize: 'clamp(28px, 4.6vw, 40px)' }}>Want a free demo?</h2>
            <p className="lead" style={{ fontSize: 17 }}>Leave your number. We will call you back, answer your questions and help you get started. Or try the live demo yourself right now.</p>
            {site.phone && <p style={{ margin: '0 0 6px' }}><b>Phone / WhatsApp:</b> <a href={`tel:${site.phone.replace(/\s/g, '')}`}>{site.phone}</a></p>}
            {site.email && <p style={{ margin: 0 }}><b>Email:</b> <a href={`mailto:${site.email}`}>{site.email}</a></p>}
          </div>
          <ContactForm />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
