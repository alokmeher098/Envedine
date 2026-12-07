import LegalPage from '@/components/LegalPage';
import { GRIEVANCE_DAYS, GUEST_DATA_DAYS, PRIVACY_VERSION, site } from '@/lib/site';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Privacy notice' };

export default function Privacy() {
  const g = site.grievance;
  return (
    <LegalPage title="Privacy notice" updated={PRIVACY_VERSION}>
      <p>This notice explains, in plain words, what personal data {site.company} (“Envedine”, “we”) collects, why, how long we keep it, and your rights under India’s <b>Digital Personal Data Protection Act, 2023</b> and the <b>Digital Personal Data Protection Rules, 2025</b>.</p>

      <h2 id="who">1. Who we are and who decides</h2>
      <ul>
        <li><b>For restaurant owners and website visitors</b>, Envedine is the <b>Data Fiduciary</b>: we decide why and how your data is used.</li>
        <li><b>For guests of a restaurant</b> (people who order from a table QR code), the <b>restaurant</b> is the Data Fiduciary. Envedine is its <b>Data Processor</b> and uses that data only to run the restaurant’s menu, orders and bills, on the restaurant’s instructions. Guests can contact the restaurant, or us, about their data.</li>
      </ul>

      <h2 id="what">2. What we collect, and why</h2>
      <div className="table-box">
        <table className="t">
          <thead><tr><th>Data</th><th>Whose</th><th>Why (purpose)</th></tr></thead>
          <tbody>
            <tr><td>Name, mobile, email, password (stored only as a secure hash)</td><td>Restaurant owner</td><td>Create and secure your account, contact you about it, send invoices</td></tr>
            <tr><td>Restaurant name, city, GSTIN, FSSAI number, UPI ID, address</td><td>Restaurant</td><td>Show on the menu and on GST bills; let guests pay you</td></tr>
            <tr><td>Subscription plan and payment references (UTR, payment ID)</td><td>Restaurant owner</td><td>Bill you for Envedine and keep tax records</td></tr>
            <tr><td>Staff names, roles, shifts, phone (optional), attendance</td><td>Restaurant staff</td><td>Attendance records the restaurant keeps</td></tr>
            <tr><td>Table number, optional first name, order note, order, feedback rating and comment</td><td>Guests</td><td>Send the order to the kitchen, show its status, make the bill</td></tr>
            <tr><td>Mobile number, number of visits and loyalty points (only if the guest gives their number)</td><td>Guests of restaurants that use loyalty points</td><td>Count visits and give the restaurant’s loyalty reward</td></tr>
            <tr><td>Name, phone, restaurant, city, message</td><td>People who fill our contact form</td><td>Call you back about a demo</td></tr>
            <tr><td>IP address, time and type of sign-ins and important actions</td><td>Owners and staff logins</td><td>Security: detect and stop misuse (security log)</td></tr>
          </tbody>
        </table>
      </div>
      <p>We collect only what is needed for these purposes. Guests do not need to give their name or phone number to order; giving a number for loyalty points is optional. We do not knowingly collect data of children: owner accounts are only for people aged 18 or older.</p>

      <h2 id="consent">3. Consent and how to withdraw it</h2>
      <ul>
        <li>When you sign up, you agree to this notice. Messages with tips and offers are <b>optional</b> and need a separate tick.</li>
        <li>You can withdraw consent at any time, as easily as you gave it: in <a href="/account/privacy">Account → Privacy and my data</a>, or by writing to our Grievance Officer. Withdrawing does not affect what was done before. If you withdraw consent needed to run your account, we will close the account.</li>
      </ul>

      <h2 id="share">4. Who we share data with</h2>
      <p>We do not sell personal data and do not use it for advertising. We share it only with service providers who help us run Envedine, under contracts that require them to protect it: our server and database hosting provider, our payment provider (for example Razorpay) when you pay online. Sign-in codes are sent from our own mail server and SMS gateway. We may disclose data when the law requires it.</p>
      <p>We aim to keep data on servers in India. If any provider processes data outside India, we will do so only where the law allows.</p>

      <h2 id="security">5. How we protect it</h2>
      <ul>
        <li>HTTPS encryption for all connections; passwords and staff PINs stored only as one-way hashes.</li>
        <li>Each restaurant’s data is kept in its own separate area of the database; every request is checked for the right login and plan.</li>
        <li>Repeated wrong passwords or PINs are blocked. Access is limited to people who need it.</li>
        <li>A security log of sign-ins and important actions is kept for at least <b>one year</b>, to detect and investigate misuse.</li>
        <li>Regular backups so data can be restored.</li>
      </ul>

      <h2 id="breach">6. If there is a data breach</h2>
      <p>If a personal data breach happens, we will inform the people affected without delay, in plain language, with what happened, the likely impact, what we are doing and what they can do. We will also report it to the <b>Data Protection Board of India</b> as the law requires (including a detailed report within 72 hours of becoming aware of it).</p>

      <h2 id="retention">7. How long we keep it</h2>
      <ul>
        <li><b>Account and restaurant data:</b> while your account is active. When you delete your account, we erase it straight away.</li>
        <li><b>Guest names and order notes:</b> removed automatically {GUEST_DATA_DAYS} days after the order. Bills (without the guest’s name) stay with the restaurant for its accounts.</li>
        <li><b>Loyalty points:</b> a guest’s mobile number and points are erased automatically 1 year after their last visit.</li>
        <li><b>Inactive accounts:</b> if an account is not used for 3 years, we will warn the owner at least 48 hours before erasing it.</li>
        <li><b>Payment and invoice records:</b> kept for as long as tax law requires (usually 8 years), without other personal data.</li>
        <li><b>Contact-form requests:</b> up to 1 year. <b>Security logs:</b> at least 1 year.</li>
      </ul>

      <h2 id="rights">8. Your rights</h2>
      <ul>
        <li><b>Access:</b> get a summary of your data, what we do with it and who it was shared with. Download all of it in <a href="/account/privacy">Account → Privacy and my data</a>.</li>
        <li><b>Correction and completion:</b> fix or complete your details.</li>
        <li><b>Erasure:</b> delete your account and all restaurant data (self-service in your account).</li>
        <li><b>Withdraw consent</b> at any time (see section 3).</li>
        <li><b>Nominate</b> a person to use these rights for you in case of death or incapacity.</li>
        <li><b>Grievance:</b> complain to our Grievance Officer (below). If you are not satisfied, you can complain to the <b>Data Protection Board of India</b>.</li>
      </ul>
      <p>We reply to requests and complaints within <b>{GRIEVANCE_DAYS} days</b>. We may ask you to confirm your identity first.</p>

      <h2 id="cookies">9. Cookies</h2>
      <p>We use one essential cookie to keep you signed in. The guest menu stores the guest’s order IDs on their own phone so they can see their order status. We do not use advertising or tracking cookies.</p>

      <h2 id="grievance">10. Grievance Officer and contact</h2>
      <p>
        <b>Grievance Officer:</b> {g.name || '[NAME]'}<br />
        <b>Email:</b> {g.email ? <a href={`mailto:${g.email}`}>{g.email}</a> : '[EMAIL]'}<br />
        <b>Phone:</b> {g.phone || '[PHONE]'}<br />
        <b>Address:</b> {site.company}{site.address ? `, ${site.address}` : ', [ADDRESS]'}
      </p>
      <p>Signed-in owners can also use <a href="/account/privacy">Account → Privacy and my data</a>.</p>

      <h2 id="changes">11. Changes to this notice</h2>
      <p>If we change this notice in a way that matters, we will tell owners by email or in their account before the change applies, and ask for consent again where needed.</p>
    </LegalPage>
  );
}
