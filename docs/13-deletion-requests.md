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
   This frees the bed, but it does **not** turn off their sign-in or remove any data.
4. **Close the account** (owner → Properties → the hostel → Residents → **Close account**, shown for moved-out
   residents). This is permanent and:
   - turns off their sign-in, signs them out everywhere, and frees their email address;
   - deletes their phone, date of birth, address, college, blood group, guardian and emergency contacts;
   - deletes their uploaded documents and files (also from storage), complaints, leave, visitor and feedback records,
     emergency alerts, notifications, and their phones' push tokens.
5. **What stays:** their name and resident code, stay dates, every rent charge, payment, receipt and refund, and the
   activity log. A public review also stays, with nothing that links it to them; they can delete it themselves first.
   The privacy policy tells the person these are kept.
6. **Tell the person it's done**, and what was kept and why.

Pressing Close account twice is harmless: the second time nothing changes. The profile records when it was closed
(`closedAt`), the date of birth is empty, and a closed account can no longer be edited or have its status changed.
If storage can't delete a file at that moment, the message says how many are left; they keep their record and are
retried by the nightly cleanup (and by pressing Close account again), so none is lost track of.

For a manager's request the owner deactivates their staff record (Staff → Deactivate), which also turns off their
sign-in. There's no "clear their details" action for staff yet (see below).

## Not built yet

- Closing is for residents. A manager's own phone and email are kept on their staff record after deactivating; the
  StayPookie team removes them on request.
- Closing doesn't reverse earlier things: an old activity-log line that names the resident, and staff notifications
  that mention their name, stay as part of the hostel's records.
- There's no StayPookie support email yet, so owners and anyone the hostel can't help have no direct address. Add one
  to the privacy policy when it exists.
