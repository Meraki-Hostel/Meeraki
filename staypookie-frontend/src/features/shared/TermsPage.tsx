import { Link } from 'react-router-dom';
import { LegalDoc } from './LegalPages';

export function TermsPage() {
  return (
    <LegalDoc title="Terms of use" updated="18 December 2026">
      <h2>The service</h2>
      <p>
        StayPookie is software for running hostels and PGs: rooms and beds, residents, rent, requests and notices, on the
        website and the mobile app. Your hostel gives you access; by using StayPookie you agree to these terms and to the{' '}
        <Link to="/privacy" className="font-medium text-clay-600 underline">privacy policy</Link>.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>Accounts are created by the hostel. Use your own account only and keep your password to yourself.</li>
        <li>Tell your hostel office straight away if you think someone else has used your account.</li>
        <li>Keep your details correct; you can update most of them on your profile.</li>
      </ul>

      <h2>The hostel&apos;s part</h2>
      <ul>
        <li>The hostel sets its own rent, charges, deposits and house rules, and is responsible for them.</li>
        <li>The hostel is responsible for the records it adds about residents and for having a reason to keep them.</li>
        <li>Decisions such as leave approvals, visitor entry and refunds are made by the hostel, not by StayPookie.</li>
      </ul>

      <h2>Payments</h2>
      <ul>
        <li>Rent paid online goes through Razorpay to the hostel. A payment counts only once Razorpay confirms it.</li>
        <li>Cash or other payments are recorded by hostel staff, and a receipt is created for each one.</li>
        <li>Questions about amounts, late fees or refunds go to your hostel office.</li>
      </ul>

      <h2>Fair use</h2>
      <ul>
        <li>Don&apos;t try to see or change records that aren&apos;t yours, or get around the app&apos;s checks.</li>
        <li>Upload only files you are allowed to share, and nothing illegal, offensive or harmful.</li>
        <li>Use emergency alerts for real emergencies.</li>
      </ul>

      <h2>Availability</h2>
      <p>
        We work to keep StayPookie running and your data safe, but we can&apos;t promise it will never be unavailable or
        error-free. Keep important documents of your own as well.
      </p>

      <h2>Changes</h2>
      <p>If we change these terms we will update the date at the top of this page.</p>

      <h2>Contact</h2>
      <p>Contact your hostel office first; they can reach the StayPookie team if needed.</p>
    </LegalDoc>
  );
}
