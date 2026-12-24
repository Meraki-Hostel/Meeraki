# Account and data deletion requests

Google Play and the App Store require a way for people to ask for their account and data to be deleted. In StayPookie
that is the **Deleting your account or data** section of the privacy policy (`/privacy#deletion`). The mobile app's
"Delete my account or data" row opens the same page.

## How a request arrives

- A signed-in **resident** or **manager** presses **Request deletion** on that page and confirms.
- `POST /api/v1/account/deletion-request` records it in the activity log and sends an in-app notification
  ("Account deletion requested"), which also goes to phones as a push:
  - a resident's request goes to their hostel's managers and to the organization's owners;
  - a manager's request goes to the owners.
- Nothing is deleted automatically. Asking again within 30 days doesn't notify anyone a second time; the page shows the
  date of the first request.
- **Owners** can't use the button (the API answers `FORBIDDEN`): closing a whole organization goes through the
  StayPookie team.
- People who can't sign in ask the hostel office, which handles it the same way.

There's no separate table: the request is the activity row plus the notifications, so no migration was needed.
The activity row names the person but not their email, because the activity log is kept after an account is closed.

## Finding requests that are still waiting

There's no "pending" list or status yet, so keep track of the 30 days yourself. A request can always be found again:

- **Notifications page** (the bell → View all notifications): reading or dismissing the notification only marks it read; it stays
  there as "Account deletion requested" among your latest 100 notifications.
- **Activity log** (manager → Activity; owner → Properties → the hostel → Activity): the line reads
  "*name* asked for their account and data to be deleted". A resident's line is in the student category and links to
  their profile; a manager's is in the staff category.

## What to do when one arrives (owner or manager)

1. **Reply within 30 days.** The privacy policy promises it. Contact the person to confirm the request is theirs.
2. **Settle money first.** Check for unpaid dues, a deposit to return, or a pending refund.
3. **Move them out** if they still live there (manager → Students → the resident → Status actions → Mark moved out).
   This frees the bed. It does **not** turn off their sign-in.
4. **Ask the StayPookie team to remove the rest:** their sign-in, uploaded documents and profile details (phone,
   address, guardian and emergency contacts, blood group). There's no screen for this yet (see below).
5. **Keep what the hostel must keep:** rent charges, payments, receipts and refunds for its accounts, and the activity
   log. The privacy policy tells the person these are kept.
6. **Tell the person it's done**, and what was kept and why.

For a manager's request the owner deactivates their staff record (Staff → Deactivate), which also turns off their
sign-in, then asks the team to clear their details.

## Not built yet

- Staff can't turn off a resident's sign-in, delete a resident's documents or clear their profile from the app, so
  step 4 needs the StayPookie team. A "close this resident's account" action for owners would remove that step.
- There's no StayPookie support email yet, so owners and anyone the hostel can't help have no direct address. Add one
  to the privacy policy when it exists.
