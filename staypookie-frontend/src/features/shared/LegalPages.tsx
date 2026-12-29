import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { DeletionRequestPanel } from './DeletionRequestPanel';

/** Shared layout for the public legal pages: one card, readable line length, headed sections. */
export function LegalDoc({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  // The page loads after the URL, so the browser can't jump to "#deletion" on its own (the app links there).
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    let id = hash.slice(1);
    // A hand-typed or damaged link (like "#%E0%A4%A") must not crash the page: it just doesn't scroll.
    try { id = decodeURIComponent(id); } catch { /* keep the raw text */ }
    document.getElementById(id)?.scrollIntoView();
  }, [hash]);

  return (
    <>
      <PageHeader title={title} subtitle={`Last updated ${updated}`} />
      <Card className="max-w-3xl p-6 text-sm leading-relaxed text-bark [&_h2]:mt-6 [&_h2]:font-sans [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-espresso [&_h2:first-child]:mt-0 [&_li]:mt-1 [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </Card>
    </>
  );
}

export function PrivacyPage() {
  return (
    <LegalDoc title="Privacy policy" updated="28 December 2026">
      <h2>Who this is for</h2>
      <p>
        StayPookie is software that hostels and PGs use to run their property. Your hostel decides what to record about you
        and is responsible for it; StayPookie stores and processes it for them. This page explains what is stored, who can
        see it and what you can ask for.
      </p>

      <h2>What we store</h2>
      <ul>
        <li><strong>Your account:</strong> name, email, phone number, role and sign-in history.</li>
        <li><strong>Resident details</strong> your hostel adds: college and course, date of birth, address, blood group, guardian and emergency contacts, and any ID or admission documents uploaded.</li>
        <li><strong>Your stay and rent:</strong> room and bed, rent and other charges, payments, receipts and refunds.</li>
        <li><strong>Requests you make:</strong> complaints (with any photos or videos), leave, visitors, feedback, emergency alerts and comments.</li>
        <li><strong>If you ask about a bed</strong> on a hostel&apos;s public page, or the hostel notes down your visit or call: your name, phone number, move-in month and budget. See <a href="#enquiries" className="underline">Enquiries</a> below.</li>
        <li><strong>If you write a public review</strong> of your hostel: the stars and what you wrote. See <a href="#reviews" className="underline">Public reviews</a> below.</li>
        <li><strong>On the mobile app:</strong> a notification token for your phone so we can send push notifications.</li>
        <li><strong>Staff actions:</strong> a log of what staff change, so the hostel can see who did what.</li>
      </ul>

      <h2>Who can see it</h2>
      <ul>
        <li>Residents see only their own records.</li>
        <li>A hostel's manager and staff see the residents of their own property.</li>
        <li>The hostel owner sees the properties in their own organization. No other organization can see your data.</li>
        <li>The StayPookie team can access data only to run, secure and support the service.</li>
      </ul>

      <h2>Services we use</h2>
      <p>To run StayPookie we use a few providers, who only process data to provide their service to us:</p>
      <ul>
        <li>Neon (database) and Cloudflare R2 (uploaded files and documents).</li>
        <li>Render and Netlify (hosting the server and the website).</li>
        <li>Razorpay (online rent payments). Card and UPI details are entered on Razorpay&apos;s checkout and are not stored by StayPookie.</li>
        <li>Resend (email such as invitations and password reset) and Expo / Google Firebase (push notifications).</li>
      </ul>

      <h2>How it is protected</h2>
      <ul>
        <li>Passwords are stored only as secure hashes, never in plain text.</li>
        <li>Uploaded files are private and opened through short-lived links.</li>
        <li>All traffic uses HTTPS, and every request is checked against your role and hostel.</li>
      </ul>

      <h2>How long it is kept</h2>
      <p>
        Your data is kept while your account is active and for as long as your hostel needs it for its records, for example
        rent receipts for its accounts. Ask your hostel office if you want to know what they keep and for how long.
      </p>

      <h2 id="enquiries">Enquiries about a bed</h2>
      <ul>
        <li><strong>Who gets it:</strong> only the hostel you asked. Its manager and owner use it to call or message you about a bed.</li>
        <li><strong>Under 18:</strong> a parent or guardian should ask, with their own name and number.</li>
        <li><strong>If a resident sent you the link:</strong> the hostel sees which resident it was. The resident sees that someone asked and how far it got, but not your name or number.</li>
        <li><strong>How long:</strong> if you don&apos;t move in, it is deleted 12 months after the hostel last updated it or you last asked, whichever is later. If you do, it is kept with your resident record.</li>
        <li><strong>To have it deleted sooner,</strong> or to stop being contacted, tell the hostel. The phone number is on its page.</li>
      </ul>

      <h2 id="reviews">Public reviews</h2>
      <ul>
        <li><strong>Who can read it:</strong> everyone, on your hostel&apos;s public page. Your name and room are not shown there or to the hostel. StayPookie knows who wrote it, to check that you lived there.</li>
        <li><strong>Private feedback</strong> to your hostel office is separate and is never made public.</li>
        <li><strong>Your control:</strong> you can change or delete your review at any time under Feedback.</li>
        <li><strong>If your account is closed:</strong> the review stays, with nothing that links it to you. Delete it first if you don&apos;t want that.</li>
        <li><strong>If you report a review:</strong> we store your reason and details, not who you are. The <a href="/review-rules" className="underline">review rules</a> explain how we decide.</li>
      </ul>

      <h2>What you can ask for</h2>
      <ul>
        <li>See and correct your details: most are on your profile; for the rest, ask your hostel office.</li>
        <li>A copy of your records: residents can click &ldquo;Download my data&rdquo; on My profile on the website to get one file with their details, stay, rent and payments, requests and the list of their documents. You can also ask your hostel office.</li>
        <li>Deletion of your account and data: see below.</li>
      </ul>

      <h2 id="deletion">Deleting your account or data</h2>
      <p>
        You can ask for your StayPookie account and the data linked to it to be deleted. Signed in, use the button below;
        your hostel is told straight away. You can also ask your hostel office in person.
      </p>
      <ul>
        <li><strong>What is deleted:</strong> your sign-in, your profile and resident details, uploaded documents, your requests (complaints, leave, visitors, feedback, emergency alerts), your notifications and your phone&apos;s notification token.</li>
        <li><strong>What the hostel may keep:</strong> rent charges, payments, receipts and refunds it needs for its accounts and the law, and its log of staff actions. These are kept only as long as needed. A public review stays without any link to you, unless you delete it first.</li>
        <li><strong>How long it takes:</strong> the hostel replies within 30 days. Nothing is deleted before then, and you can keep using your account.</li>
        <li><strong>If you can&apos;t sign in:</strong> contact your hostel office and they will handle it the same way.</li>
      </ul>
      <DeletionRequestPanel />

      <h2>Contact</h2>
      <p>For anything about your data, contact your hostel office first; they can reach the StayPookie team if needed.</p>

      <h2>Changes</h2>
      <p>If we change this policy we will update the date at the top of this page.</p>
    </LegalDoc>
  );
}
