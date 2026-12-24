# 12 — Accounts and Access

Every outside service StayPookie depends on, who owns the account, and who else can get in. **No passwords, keys or recovery codes here** — those stay in the account owners' password managers.

Rule: every service has an **owner** and at least one **second person** with access, so nobody is the only way in on launch day.

_Checked from outside on 2026-12-23 (DNS lookups and public URLs)._

> **Open risk:** today one person holds every account except GitHub. Before launch, give at least one more team member access to each service (or to a shared password manager vault) and fill in the last column.

## Services

| Service | Used for | What was checked | Owner | Second access |
| --- | --- | --- | --- | --- |
| **BigRock** | Domain `staypookie.com` and its DNS (nameservers `dns1–4.bigrock.in`) | Nameservers resolve | pawankushwahh | **none** |
| **Netlify** | Website at `https://app.staypookie.com` (CNAME → `staypookie.netlify.app`) | Loads over HTTPS, HSTS on | pawankushwahh | **none** |
| **Render** | API at `https://staypookie.onrender.com` | `/health` and `/ready` OK; free-plan sleep, ~28 s first request (#79) | pawankushwahh | **none** |
| **Neon** | Production PostgreSQL | `/ready` reaches the database | pawankushwahh | **none** |
| **Razorpay** | Online rent, refunds, hostel payouts (Route) | `onlinePayments: true` in `/api/v1/app/config`; live mode is #76 | pawankushwahh | **none** |
| **Resend** | Sending invitation and password-reset email | DKIM (`resend._domainkey`) and SPF on `send.staypookie.com` are set | pawankushwahh | **none** |
| **Zoho Mail** | Receiving mail at `@staypookie.com` (MX → Zoho) | MX and SPF records set | pawankushwahh | **none** |
| **Expo / EAS** | Mobile builds and push notifications | `pushEnabled: true` in `/api/v1/app/config` | pawankushwahh | **none** |
| **Google Play Console** | Android app listing (#77) | Not set up yet | pawankushwahh | **none** |
| **Firebase** | FCM credentials for Android push | Not checked | pawankushwahh | **none** |
| **Cloudflare R2** | Uploaded files (documents, complaint photos); used in production (`STORAGE_MODE=r2`) | Confirmed by Pawan | pawankushwahh | **none** |
| **GitHub** | Code, issues, CI (`Meraki-Hostel` org) | All four are org owners and repo admins | pawankushwahh | Rakshita-0206, Bhagwati23, Neeraj-NP |

## DNS records (as of 2026-12-23)

| Name | Type | Points to | For |
| --- | --- | --- | --- |
| `app.staypookie.com` | CNAME | `staypookie.netlify.app` | Website |
| `staypookie.com` | MX | `mx.zoho.in`, `mx2.zoho.in`, `mx3.zoho.in` | Incoming mail |
| `staypookie.com` | TXT | `v=spf1 include:zoho.in ~all`, Zoho verification | Mail |
| `send.staypookie.com` | MX, TXT | Resend (`forge.rmta.net`) | Outgoing mail |
| `resend._domainkey.staypookie.com` | TXT | DKIM key | Outgoing mail |
| `_dmarc.staypookie.com` | TXT | `v=DMARC1; p=none;` | Mail reporting only |

The API uses Render's own domain; there is no `api.staypookie.com`.

## When someone leaves the team

Remove them from every service above, rotate any key they could see (JWT secrets, Razorpay, Resend, Expo token), and update this page.
