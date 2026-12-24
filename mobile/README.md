# StayPookie mobile app

The Android and iOS app for StayPookie, for residents, managers/wardens and owners. Built with Expo (SDK 58). It talks to the same API as the web app. Plan and scope: [`docs/10-mobile-app.md`](../docs/10-mobile-app.md).

## Run it locally

You need Node 20+, the backend running, and a phone or emulator.

1. Start the API (`cd backend && npm run dev`). For push, set `PUSH_MODE=console` (the dev default); pushes are logged instead of sent.
2. Configure the app:
   ```bash
   cd mobile
   npm install
   cp .env.example .env
   ```
   In `.env`, set `EXPO_PUBLIC_API_BASE_URL` to your computer's **LAN IP**, e.g. `http://192.168.1.10:4000/api/v1`. On a phone, `localhost` means the phone itself.
3. Start it:
   ```bash
   npm start          # then press a (Android emulator) or scan the QR code
   ```
   Expo Go works for most screens. Online payment (Razorpay) and push notifications need a **development build**:
   ```bash
   npm run android    # or: npm run ios (macOS + Xcode)
   ```

Demo logins come from the backend's dev seed (`npm run db:seed`): `student@demo.com`, `manager@demo.com`, `owner@demo.com`, password `meraki@123`. Pick the matching role on the sign-in screen.

## Check a change

```bash
npm run verify     # contract up to date + typecheck + lint + unit tests
```

Then click through the affected role on a real phone against a local API.

**On Windows:** this works with the default `core.autocrlf=true`. The contract check ignores line endings, and `.gitattributes` keeps the contract files LF on every OS, so `sync:contract` doesn't show up as a change to every line.

## What's in the app

| Role | Screens |
| --- | --- |
| Resident | Home, rent (pay online, receipts), complaints with photos, leave, visitors, notices, profile, documents, feedback, emergency |
| Manager / warden | Today, approvals (leave, visitors, complaints), walk-in visitors, dues + record payment + reminders, maintenance, inventory, announcements, emergency alerts, residents and rooms (read-only, apart from verifying or rejecting documents) |
| Owner | Dashboard and trends, finance (read-only), complaints, properties, staff, events |

Admission, room setup, staff management, payout accounts, plans and settings stay on the web app.

## Builds and releases

[EAS](https://docs.expo.dev/eas/) builds in the cloud; no local Xcode or Android Studio is needed for store builds.

```bash
npx eas-cli@latest init                              # once: links the Expo project, writes the project id
npx eas-cli@latest build --profile preview           # installable test build
npx eas-cli@latest build --profile production        # store build
npx eas-cli@latest submit --platform android|ios     # upload to the stores
```

Release builds read two public variables (set per profile in `eas.json`, or as EAS environment variables on expo.dev):

- `EXPO_PUBLIC_WEB_URL` — the web app (`https://app.staypookie.com`). Without it the app hides *Forgot password?*, *Open StayPookie on the web*, *Privacy policy* and *Delete my account or data*; Google Play requires the last two. Set for `preview` and `production`.
- `EXPO_PUBLIC_PLAY_STORE_URL` (and `EXPO_PUBLIC_APP_STORE_URL`) — the store page for the "Update required" screen. Leave empty until the app is published; the screen then tells people to contact their hostel admin instead of showing a button.

Push notifications need FCM (Android) and APNs (iOS) credentials, set with `npx eas-cli@latest credentials`, and the API running with `PUSH_MODE=expo`.
