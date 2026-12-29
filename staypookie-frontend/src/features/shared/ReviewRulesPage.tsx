import { Link } from 'react-router-dom';
import { LegalDoc } from './LegalPages';

/** Keep in step with docs/15-review-rules.md, which the team follows when it decides a report. */
export function ReviewRulesPage() {
  return (
    <LegalDoc title="How reviews work" updated="28 December 2026">
      <p>Some hostels on StayPookie show reviews on their public page. The same rules apply to every hostel. The hostels are StayPookie customers.</p>

      <h2>Who can write one</h2>
      <ul>
        <li>Only people the hostel has on record as living there now or in the past, once they have been there for 30 days and paid at least one rent in full. One review per stay.</li>
        <li>Every resident is asked once, as soon as they can write one, even if they have left by then. Nobody is chosen or left out.</li>
        <li>Nobody is paid or rewarded for a review, and a hostel must not offer anything for one or push anyone to write or change it.</li>
        <li>Feedback sent privately to the hostel office is never shown as a review.</li>
      </ul>

      <h2>What is shown</h2>
      <ul>
        <li>The stars, the words, the month, and whether the person lives there now or used to. Not their name or room, to visitors or to the hostel.</li>
        <li>A review is public as soon as it is posted, newest first. Nobody approves it first.</li>
        <li>An average is shown only once a hostel has 10 reviews.</li>
        <li>The writer can change or delete their own review at any time. If they change it, an old reply from the hostel is removed.</li>
      </ul>

      <h2>What the hostel can do</h2>
      <p>It can show all its reviews or none, and reply to them. It can&apos;t change, delay, hide or remove a single one.</p>

      <h2 id="removal">What we remove</h2>
      <p>Anyone can report a review. The StayPookie team checks it, and the review stays up until we decide. We remove a review only if it:</p>
      <ol className="mt-2 list-decimal pl-5">
        <li>is abusive, threatening or hateful;</li>
        <li>names a private person, or shares a phone number, room number or other private details;</li>
        <li>makes a serious claim of fact that is shown to be false;</li>
        <li>is not about living there, or is an advertisement;</li>
        <li>was paid for, forced, or not written by the resident; or</li>
        <li>breaks the law.</li>
      </ol>
      <p>A low rating, a harsh opinion, or a hostel that disagrees is not a reason to remove a review. The writer is told which rule it broke. A removed review can&apos;t be posted again.</p>

      <h2>If you close your account</h2>
      <p>Your review stays on the page with nothing that links it to you. If you don&apos;t want that, delete it before your account is closed. See the <Link to="/privacy#reviews" className="font-medium text-clay-600 underline">privacy policy</Link>.</p>
    </LegalDoc>
  );
}
