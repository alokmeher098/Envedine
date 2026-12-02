import LegalPage from '@/components/LegalPage';
import { site } from '@/lib/site';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Terms of service' };

export default function Terms() {
  return (
    <LegalPage title="Terms of service" updated="2 December 2026">
      <p>These terms are between {site.company} (“Envedine”, “we”) and the restaurant or business that signs up (“you”). By creating an account you agree to them.</p>
      <h2>1. The service</h2>
      <p>Envedine provides software for restaurants and cafes: a QR menu and ordering for guests, kitchen and waiter screens, GST billing, stock, expenses, staff attendance and reports, used through a web browser.</p>
      <h2>2. Your account</h2>
      <ul>
        <li>You must give correct details and keep your password and staff PINs safe. You are responsible for what is done with your account and PINs.</li>
        <li>You are responsible for your menu, prices, taxes (including GST rates and GSTIN shown on bills) and for following the laws that apply to your business.</li>
      </ul>
      <h2>3. Free trial, plans and payment</h2>
      <ul>
        <li>New accounts get a 14-day free trial. After that, a paid plan is needed to keep using Envedine.</li>
        <li>Plans are billed monthly or yearly in advance at the prices shown on our website. Prices exclude GST where applicable.</li>
        <li>If a payment is not made, your account gets a 3-day grace period, after which your menu and staff screens are paused until payment. Your data is kept.</li>
        <li>We may change prices with at least 30 days’ notice. Changes apply from your next renewal.</li>
      </ul>
      <h2>4. Money from your guests</h2>
      <p>UPI payments from your guests go directly to the UPI ID you set. Envedine does not collect, hold or process your guests’ money and takes no commission on it.</p>
      <h2>5. Acceptable use</h2>
      <p>Do not use Envedine for anything illegal, to send spam, or to try to access other restaurants’ data or our systems without permission. We may suspend accounts that break these terms.</p>
      <h2>6. Your data and your guests’ data (DPDP Act)</h2>
      <ul>
        <li>Your restaurant data belongs to you. You can download all of it at any time and delete your account from <a href="/account/privacy">Account → Privacy and my data</a>. How we handle your data is in our <a href="/privacy">Privacy notice</a>.</li>
        <li>For personal data of your guests and staff (for example a guest’s first name or a staff member’s phone number), <b>you are the Data Fiduciary</b> and Envedine is your <b>Data Processor</b> under the Digital Personal Data Protection Act, 2023. We process that data only to provide Envedine to you and on your instructions, keep it secure, do not use it for our own purposes, help you answer your guests’ and staff’s requests, tell you without delay about any breach affecting it, and erase it when you delete your account.</li>
        <li>You are responsible for collecting only what you need from guests and staff, and for telling them how their data is used. Guest names and notes are removed automatically after 90 days.</li>
      </ul>
      <h2>7. Availability and liability</h2>
      <p>We work to keep Envedine available and your data safe, but the service is provided “as is” and may sometimes be unavailable for maintenance or reasons outside our control. To the extent the law allows, our total liability is limited to the fees you paid us in the 3 months before the event.</p>
      <h2>8. Cancelling</h2>
      <p>You can stop using Envedine at any time. Refunds follow our <a href="/refund">Refund policy</a>.</p>
      <h2>9. Grievance Officer and contact</h2>
      <p>Grievance Officer: {site.grievance.name || '[NAME]'}, {site.grievance.email || '[EMAIL]'}{site.grievance.phone ? `, ${site.grievance.phone}` : ''}. We reply to complaints within 30 days.</p>
      <p>{site.company}{site.address ? `, ${site.address}` : ''}. {site.email && <>Email: <a href={`mailto:${site.email}`}>{site.email}</a>. </>}{site.phone && <>Phone: {site.phone}.</>}</p>
      <p>These terms are governed by the laws of India.</p>
    </LegalPage>
  );
}
