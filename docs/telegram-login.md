# Telegram code login

## Current welcome screen

The welcome screen has one action: «Зайти через Telegram». No phone number, username, country picker or identity tabs are collected by the login UI. After session restoration, the client prepares one browser-bound challenge with `start`. The button is then a direct `t.me/pereplet_bookshelf_bot?start=…` link with no popup or new-tab target. The challenge and code-entry state are kept in this tab’s session storage, so returning from the bot restores the code card. StrictMode and remounts reuse the pending challenge instead of issuing duplicate requests.

The original `bookshelf_begin_login`, `bookshelf_bind_login` and `bookshelf_consume_login` operations support this flow. The server uses the numeric ID supplied by Telegram. Existing profiles are reused. The username returned by Telegram is profile data; users do not type it to sign in.

After the first click, a small code card appears below the same button. The input accepts six digits, preserves leading zeroes, supports paste and automatically verifies a complete code. Errors retain the input for correction. An unanswered challenge expires after ten minutes, and the same button requests a new challenge. Reopening the bot keeps the current challenge.

Historical migration `20261210120000_requested_telegram_login.sql` was observed in the live database before this design change. Its phone and requested-identity operations are no longer called. Keep the migration history and existing data; do not reapply it or use its operations in the current login flow.

Browser verification confirmed the simplified welcome screen, successful live challenge creation, the bot deep link and the code card. Receiving an actual Telegram code and completing a real account login still require a user test. The frontend was not published.

## Connect the bot without sharing its token in chat

Bot: **@pereplet_bookshelf_bot**. Intended administrator: **@vera_slastenova**.

1. In the project terminal, authenticate the official Supabase CLI: `npx supabase login`.
2. Run `node telegram-bot/connect.mjs`.
3. Paste the BotFather token at the hidden terminal prompt. It is not echoed, printed, committed, sent in chat, or passed as a shell argument. The script checks the bot identity, stores secrets in Supabase, deploys the Edge Function and registers a protected Telegram webhook. Its temporary file is owner-readable only and removed afterward.
4. Tell the agent setup is complete. The agent can then review/apply `supabase/migrations/20261210030000_telegram_accounts.sql`, run the RLS checks, and activate the prepared welcome screen as `index.html`.

Existing migrations were applied through the dashboard. Do not blindly run `supabase db push`: its history must first be reconciled with the existing database.

## Permissions

- A verified Telegram login creates a normal Supabase Auth session. The browser never receives the service-role key or bot token.
- Database RLS permits verified readers to view books. Inserts bind `owner_user_id` to `auth.uid()`.
- Only a card's creator or the administrator may update details, availability, or `deleted_at`. Removal remains recoverable; no physical DELETE privilege is granted.
- Admin membership is stored server-side. On the first successfully verified login of `@vera_slastenova`, the bot-provided numeric Telegram ID is pinned. Later username changes cannot transfer that role.
- Legacy anonymous column grants and every token-only save RPC are revoked at activation. Hiding buttons is additional UI behavior, not the access control boundary.
- Existing book edit keys can claim ownership once after a verified login in the same browser. Entries without a provable creator remain editable by the administrator.
- Editing/removal buttons are omitted for other readers. Their availability label has no click handler.

## Code exchange

1. The browser requests a random challenge and retains a private random secret. Only the public challenge ID is included in the bot deep link.
2. A private `/start` message from a real Telegram sender binds that challenge to a numeric Telegram ID. A secret webhook header authenticates Telegram callbacks.
3. The bot sends a six-digit code. The database stores a session-bound hash, not the code.
4. The browser submits the code and private browser secret. A locked database transaction enforces expiry, a five-attempt cap and single consumption.
5. The server creates/looks up the verified Telegram profile and generates a one-use Supabase session token. Synthetic email addresses are random to prevent email pre-registration attacks.

Login challenges expire after ten minutes. New challenges are rate-limited by a salted IP hash. Cross-origin requests are limited to configured site origins. Do not add a general origin wildcard.

## Validation status

- `node --test tests/telegram-protocol.test.mjs`: protocol unit tests.
- `tests/telegram-rls.sql`: ownership/admin/database checks, code replay and attempt limits. The prepared migration plus this test suite were successfully exercised in a transaction and fully rolled back; the existing catalog permissions were verified unchanged. Run again after activation as needed.
- Live OTP delivery and the first admin login require the bot secrets and a completed activation. They cannot be verified from a static preview.

Official references: https://core.telegram.org/bots/api#setwebhook ; https://core.telegram.org/bots/features#deep-linking ; https://supabase.com/docs/reference/javascript/auth-admin-generatelink ; https://supabase.com/docs/guides/database/postgres/row-level-security .

## Delivery troubleshooting

The configuration endpoint now checks Telegram getWebhookInfo and returns only safe delivery flags/counts, never the bot token, callback secret, code or Telegram identifiers. The webhook responds to an unlinked /start with instructions, and to expired/used challenges with a retry message. Diagnostic events contain only a reason label.

On 2026-12-10, Telegram reported the expected webhook URL, no pending updates and no delivery error. A received callback returned HTTP 200 without binding any browser challenge; the exact original message was deliberately not logged. The revised bot responses need verification with a fresh site-generated link.

## Club registration activated on 2026-12-10

Migration `20261210160000_club_membership.sql` is applied to `cprluwubsbishqwexlso`. It adds the missing profile fields `district_id` and `registration_completed_at`, the shared district list and the registration/member-book/admin operations used by the current React UI. This fixes the profile lookup error after Telegram verification. Existing books and profiles are preserved.

A verified Telegram session with incomplete club registration stays on the welcome screen. The registration dialog saves a name and district; its response is requested as a single profile. A completed profile opens the catalog. Only an administrator can fetch the paginated member list. The new member save operation takes the owner name from the profile and uses district IDs.

`tests/club-membership.sql` checks registration, pending-account restrictions, member privacy, admin access, book ownership and preservation of the club name on later Telegram logins. The migration plus these tests were exercised in one transaction and rolled back before applying the migration. The live schema was then checked separately: both profile fields and the registration function exist; all 19 books and the existing profile remain; no test profiles remain.

The current frontend unit tests and production build pass. Browser automation was not used. A real Telegram code exchange was not repeated during this repair.

## Code-entry layout and resend cooldown

When code entry is visible, LoginScreen centers the logo, Telegram action and code
widget as one compact group. Available height follows VisualViewport changes;
the logo shrinks to the space left by the controls. The information disclosure
has its own scroll area when expanded, so long explanatory text does not expand
the initial login layout indefinitely. Very small viewports still allow normal
page scrolling rather than clipping essential controls.

The Telegram action becomes «запросить код повторно». A real disabled button
shows a ten-second countdown. The absolute resend deadline is stored with the
visitor-specific local challenge, so returning from Telegram or reloading does
not restart or bypass it. This is an interface cooldown, not a replacement for
server authorization or validation. An expired challenge is replaced and opened
in the same tab on one click, without an empty tab.

The first profile form uses «Имя участника», «Байрру», the placeholder «Ваш адрес»,
«Другой» and «Создать профиль». The avatar diameter is 92px. Labels are presentation
only: district IDs and the stored profile model are unchanged.

AccountInfoField is shared by login and diagnostics. Its four points describe
account creation, Telegram/Supabase authentication, actual stored data (including
coarse first-visit location through IPWhois) and the purpose of processing plus
third-party service boundaries. It does not promise complete security or waive
statutory rights.
