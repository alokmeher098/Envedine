import LegalPage from '@/components/LegalPage';
import { site } from '@/lib/site';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Refund and cancellation policy' };

export default function Refund() {
  return (
    <LegalPage title="Refund and cancellation policy" updated="2 December 2026">
      <h2>Free trial first</h2>
      <p>Every new restaurant gets a 14-day free trial with no payment needed, so you can check Envedine works for you before paying.</p>
      <h2>Cancelling</h2>
      <p>You can stop your plan at any time by not renewing it, or by contacting us. Your plan stays active until the end of the period you paid for.</p>
      <h2>Refunds</h2>
      <ul>
        <li><b>Monthly plans:</b> payments are not refunded once the month has started.</li>
        <li><b>Yearly plans:</b> if you cancel within 7 days of paying, we refund the full amount. After that, yearly payments are not refunded.</li>
        <li><b>Payment mistakes:</b> if you were charged twice or paid the wrong amount, contact us within 30 days and we will refund the extra amount.</li>
      </ul>
      <p>Approved refunds are sent to the original payment method (or to your UPI ID for UPI payments) within 5–7 working days.</p>
      <h2>Contact</h2>
      <p>{site.company}. {site.email ? <>Email <a href={`mailto:${site.email}`}>{site.email}</a>. </> : null}{site.phone ? <>Phone {site.phone}.</> : null}</p>
    </LegalPage>
  );
}
