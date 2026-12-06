# Phone verification and the ₹0 budget

Status: decision record, 2026-12-06
Owner: BlackStudy auth

## The problem

Signup currently accepts a phone number as an account identifier, but it never
proves that the person owns that number. The only checks are:

- the number matches the Indian mobile format,
- the number is not already registered,
- Turnstile passes,
- the IP stays under 8 signups per hour.

That stops bots and bulk scripts. It does **not** stop a person from typing any
random 10-digit number and getting a working account. A senior reviewer is
right to call this out: the account is created without an OTP.

## The constraint

Production budget is **₹0**. No paid SMS gateway, no paid email plan, no card on
file. Anything that depends on a trial credit is not a production option because
it stops working when the credit runs out.

## What each option actually costs

| Option | Can it prove phone ownership? | Cost at ₹0 | Verdict |
| --- | --- | --- | --- |
| SMS OTP via Fast2SMS / MSG91 / Twilio | Yes | No — per-SMS charge + India DLT/KYC; a ₹200 recharge is the usual entry point | Blocked by budget |
| Brevo SMS | Yes | No — SMS credits are sold separately and India needs DLT/sender registration | Blocked by budget |
| Firebase Phone Auth | Yes | No — phone auth is a Blaze (billing) feature billed per SMS | Blocked by budget |
| WhatsApp Cloud API OTP | Yes (WhatsApp number) | Not reliably — authentication templates are billed, and Meta business/display-name approval is required | Not a ₹0 path today |
| **Gmail OTP via Brevo** | **No — proves email ownership** | **Yes — Brevo free tier, 300 emails/day** | **Chosen** |

There is no legitimate free SMS gateway for arbitrary Indian numbers. Free
"trial SMS" credits are one-time and cannot be the production path.

## Decision

Ship **Gmail OTP** as the zero-cost verification gate:

1. Every new account must verify a `@gmail.com` address before the account row
   is created.
2. Gmail-contact signups verify that Gmail.
3. Phone-contact signups must add a Gmail for verification. The phone number
   stays the login identifier; the Gmail is the verified contact and the
   article-drop address.
4. Existing accounts are not locked out. They can add or change their Gmail in
   the profile editor.
5. Google Sign-In accounts are already verified by Google and skip the OTP.
6. The pending signup is stored as a short-lived challenge: hashed OTP, 10
   minute expiry, 5 attempts, resend throttled, and all uniqueness checks are
   repeated when the account is finally inserted.

This raises the bar from "any 10-digit string" to "a real inbox you can read".
It does **not** prove the phone number belongs to the person. That is the one
thing ₹0 cannot buy, and it should be stated plainly to reviewers.

## If SMS is funded later

The Gmail flow is designed so an SMS transport can be added without changing
the signup state machine:

- add a provider module with the same `send` / `verify` contract,
- store the challenge channel (`email` or `sms`),
- require a funded Indian gateway with DLT registration,
- keep Gmail OTP as the fallback for users without SMS delivery.

Minimum realistic spend: roughly ₹200 for the first SMS recharge, then about
₹0.15–0.30 per OTP depending on the provider and template. Verify current
prices at signup; do not hard-code them.

## Implementation checklist

- [ ] migration: `signup_challenges` table (hashed code, expiry, attempts)
- [ ] server action: validate form and send OTP
- [ ] server action: verify OTP, re-check conflicts, create user + session
- [ ] signup UI: two-step form with resend and "start over"
- [ ] Brevo OTP email template (plain text + HTML)
- [ ] rate limits: send per IP, verify per challenge/IP
- [ ] cleanup of expired challenges
- [ ] docs: update the security checklist and this record after shipping
