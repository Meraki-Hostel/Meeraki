# Public reviews: rules and how we decide a report

A hostel's public page can show reviews from its residents. People see the same rules at `/review-rules` on the website;
when one changes, change the other.

## Before turning this on

Reviews are off (`PUBLIC_REVIEWS_ENABLED=false`) until all of these are done:

- [ ] The hostels agree to show honest reviews, including bad ones.
- [ ] A lawyer has checked the feature against India's rules for online reviews and for removing content after a complaint.
- [ ] Someone on the team is named to answer reports, and `REVIEW_REPORTS_EMAIL` goes to them.
- [ ] We agree that 10 reviews is the right number before an average is shown (`MIN_FOR_AVERAGE`).
- [ ] `/review-rules` has an address where someone can ask us to look at a decision again. There is no support address yet.

- [ ] Decide if rent paid in cash is enough. Staff record cash themselves, so a hostel could still add a made-up resident,
      wait 30 days and record a rent. Asking for an online payment would stop that, but would also shut out residents of
      hostels that only take cash.
- [ ] Decide if the owner should get one summary a day instead of a "New review" notification at once. In a small hostel the
      time alone can give away who wrote it.
- [ ] Decide if the public page should say when reviews were last switched on, or if switching should be limited. An owner
      can switch all reviews off when a bad one arrives.

## The rules

1. Only a person the hostel has on record as living there now or in the past can write one, and only after 30 days
   and at least one rent paid in full. The 30 days count from the joining date or from the day the resident was added,
   whichever is later, so a backdated joining date doesn't help. One review per stay.
2. Every resident is asked once, as soon as they can write one, even if they have left by then. Residents who already
   can are asked when reviews are turned on. No one can choose who is asked.
3. Nobody is paid or rewarded. Don't link reviews to referral rewards, discounts or anything else.
4. Private feedback is never published.
5. The hostel shows all its reviews or none. It can reply, but not change, delay, hide or remove one.
6. Names and rooms are never shown, to visitors or to the hostel. If a hostel asks who wrote a review, the answer is no.
7. The rules are the same for every hostel, whatever plan it is on.

## When a report arrives

Anyone can report a review from the public page. The report is saved and emailed to `REVIEW_REPORTS_EMAIL`. The review
stays up until someone on the team decides.

Remove a review only if it:

1. is abusive, threatening or hateful;
2. names a private person, or shares a phone number, room number or other private details;
3. makes a serious claim of fact that is shown to be false;
4. is not about living there, or is an advertisement;
5. was paid for, forced, or not written by the resident; or
6. breaks the law.

Keep it if it is only harsh, gives a low rating, or the hostel disagrees. For rule 3, ask the person who reported it for
proof. "It isn't true" is not proof; suggest that the hostel replies.

How to decide, in `backend/` with the production settings:

```bash
npm run reviews                                        # open reports, oldest first
npm run reviews keep <reportId> "Opinion, no rule broken"
npm run reviews remove <reportId> "Rule 2: names a staff member"
```

- The writer is told the reason you give when a review is removed, so write it for them to read.
- Removing settles every open report about that review, and the resident can't post it again.
- The review and the decision stay in the database, so a decision can be checked later.
- If someone's safety is at risk, act the same day.

If a report comes with a legal notice, don't decide it alone: get legal advice first.
