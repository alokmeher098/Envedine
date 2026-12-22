export type PlanId = 'cart' | 'starter' | 'growth' | 'pro';
export type Billing = 'monthly' | 'yearly';

export const PLANS: Record<PlanId, { name: string; desc: string; monthly: number; yearly: number; popular?: boolean; lead: string; items: string[] }> = {
  cart: {
    name: 'Food Cart', desc: 'For food carts and stalls run on one phone', monthly: 399, yearly: 3999, lead: 'Includes',
    items: ['One QR code on your cart: guests scan, order and get a token number', 'Token on the guest’s phone, with a beep when the food is ready', 'Pay first: guests pay by UPI or cash, the kitchen checks it, then cooks', 'Kitchen screen with sound, on the same phone or a second one', 'Guests can cancel within 2 minutes of paying; you give the cash back', 'No bills or printer needed', 'Your UPI QR shown to guests', 'Half and full plates', 'Today’s sales: cash and UPI', 'Customer feedback', 'Open / closed switch, sold-out dishes and walk-in orders right on the kitchen screen', 'Envi helper', 'Team of 1: a kitchen login'],
  },
  starter: {
    name: 'Starter', desc: 'For cafes and small restaurants', monthly: 999, yearly: 9999, lead: 'Includes',
    items: ['QR menu with photos', 'Ordering from the table', 'Group orders: friends order from their own phones and get one bill', 'Live order tracking for guests', 'Kitchen screen with sound', 'POS billing screen with printed KOT and bill (80 mm printer)', 'Takeaway orders with token numbers', 'Split bill, move and merge tables', 'Half and full plates', 'GST bills with UPI QR', 'Daily sales report', 'Customer feedback: food and service ratings with comments', 'Fake order protection: staff confirm QR orders', 'Table service: open a table when guests sit down, close it when they leave', 'Up to 15 tables', 'Team of 3: kitchen and cashier-manager logins'],
  },
  growth: {
    name: 'Growth', desc: 'For busy restaurants with staff', monthly: 1999, yearly: 19999, popular: true, lead: 'Everything in Starter, plus',
    items: ['Waiter ordering page', 'Today’s special: tap ⭐ and it shows first on the menu until midnight', 'Team of 15: you choose each person’s panels (kitchen, waiter, cashier, manager)', 'Stock with recipes and low-stock alerts', 'Expenses and profit dashboard', 'Staff attendance', 'Monthly reports and Excel download', 'Unlimited tables'],
  },
  pro: {
    name: 'Pro', desc: 'We set it up for you, online', monthly: 2499, yearly: 24999, lead: 'Every feature in Starter and Growth, plus',
    items: ['Unlimited team members', 'Loyalty points: guests earn a point each visit by mobile number and unlock your offer', 'Send a photo of your menu — we enter it all for you', 'Setup and staff help on a video call', 'QR table card design with your logo (you print it at any shop)', 'Priority WhatsApp support'],
  },
};

export const TRIAL_DAYS = 14;

// Team members each plan allows (0 = no limit) and the panels they can be given. The owner is extra.
export const PANELS = ['kitchen', 'waiter', 'cashier', 'manager'] as const;
export const TEAM: Record<PlanId, { max: number; panels: readonly string[] }> = {
  // Food cart: one phone; at most one helper with the kitchen screen.
  cart: { max: 1, panels: ['kitchen'] },
  // Starter: the cashier also runs the cafe, so their login gets manager access.
  starter: { max: 3, panels: ['kitchen', 'manager'] },
  growth: { max: 15, panels: PANELS },
  pro: { max: 0, panels: PANELS },
};
export const GRACE_DAYS = 3;
export const STARTER_TABLES = 15;

// Every outlet after an owner's first one is this much cheaper (percent).
export const OUTLET_DISCOUNT = 10;

export function price(plan: PlanId, billing: Billing, extraOutlet = false) {
  const p = billing === 'yearly' ? PLANS[plan].yearly : PLANS[plan].monthly;
  return extraOutlet ? Math.round(p * (100 - OUTLET_DISCOUNT) / 100) : p;
}

export const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');

export type RestaurantRow = {
  id: string; slug: string; schema_name: string; name: string; city: string; owner_id: string;
  plan: PlanId; billing: Billing; status: 'trial' | 'active' | 'suspended' | 'cancelled';
  trial_ends_at: string | Date; paid_until: string | Date | null; created_at: string | Date; team_code?: string;
};

export type Access = {
  ok: boolean;
  state: 'trial' | 'active' | 'grace' | 'expired' | 'suspended' | 'cancelled';
  plan: PlanId; // the plan whose features apply now (the trial gets Growth)
  until: number | null; // when the current state ends (ms)
  daysLeft: number;
};

// Works out whether a restaurant may use Envedine right now, and with which plan's features.
export function access(r: RestaurantRow, now = Date.now()): Access {
  const ms = (d: string | Date | null) => (d ? new Date(d).getTime() : 0);
  const days = (t: number) => Math.max(0, Math.ceil((t - now) / 864e5));
  if (r.status === 'suspended' || r.status === 'cancelled') return { ok: false, state: r.status, plan: r.plan, until: null, daysLeft: 0 };
  const paid = ms(r.paid_until), trial = ms(r.trial_ends_at);
  if (paid > now) return { ok: true, state: 'active', plan: r.plan, until: paid, daysLeft: days(paid) };
  // The free trial gets Growth features, except a food cart, which tries its own plan.
  const trialPlan: PlanId = r.plan === 'cart' ? 'cart' : 'growth';
  if (!paid && trial > now) return { ok: true, state: 'trial', plan: trialPlan, until: trial, daysLeft: days(trial) };
  const end = (paid || trial) + GRACE_DAYS * 864e5;
  if (now < end) return { ok: true, state: 'grace', plan: paid ? r.plan : trialPlan, until: end, daysLeft: days(end) };
  return { ok: false, state: 'expired', plan: paid ? r.plan : trialPlan, until: null, daysLeft: 0 };
}

// Plan comparison on the pricing page. true = included, false = not included, text = included with a limit.
// Each higher plan has every feature of the plans below it.
export const COMPARE: [string, (boolean | string)[]][] = [
  ['QR menu with photos and ordering from the table', ['One QR', true, true, true]],
  ['Live order tracking for guests', [true, true, true, true]],
  ['Group orders for friends at one table', [false, true, true, true]],
  ['Kitchen screen with sound', [true, true, true, true]],
  ['POS billing with printed KOT and bill', [false, true, true, true]],
  ['Half and full plates', [true, true, true, true]],
  ['Takeaway orders with token numbers', [true, true, true, true]],
  ['Split bill, move and merge tables', [false, true, true, true]],
  ['GST bills with UPI QR', ['UPI QR', true, true, true]],
  ['Daily sales report', [true, true, true, true]],
  ['Customer feedback and ratings', [true, true, true, true]],
  ['Fake order protection (staff confirm QR orders)', [true, true, true, true]],
  ['Table service (open and close tables)', [false, true, true, true]],
  ['Tables', ['No tables', 'Up to 15', 'Unlimited', 'Unlimited']],
  ['Team members with their own PIN', ['1', '3', '15', 'Unlimited']],
  ['Waiter ordering page', [false, false, true, true]],
  ['Separate cashier, waiter and manager logins', [false, false, true, true]],
  ['Today’s special', [false, false, true, true]],
  ['Stock with recipes and low-stock alerts', [false, false, true, true]],
  ['Expenses and profit dashboard', [false, false, true, true]],
  ['Staff attendance', [false, false, true, true]],
  ['Monthly reports and Excel download', [false, false, true, true]],
  ['Loyalty points for regular guests', [false, false, false, true]],
  ['We enter your whole menu from a photo', [false, false, false, true]],
  ['Setup and staff help on a video call', [false, false, false, true]],
  ['QR table card design with your logo', [false, false, false, true]],
  ['Priority WhatsApp support', [false, false, false, true]],
];
