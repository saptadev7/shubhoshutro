# Launch Checklist

Checklist for going from a working local build to a production launch of Shubhoshutro.

## 1. Environment

- [ ] `AUTH_SECRET` is set to a strong random value (required when `NODE_ENV=production`).
- [ ] `DATABASE_URL` points at production PostgreSQL; migrations applied (`pnpm db:migrate`).
- [ ] `DEMO_MODE=false` in production (or unset; it defaults to off in production).
- [ ] MSG91 credentials set (`MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`, `MSG91_SENDER_ID`) for real OTP SMS; otherwise OTP login is unavailable.
- [ ] `NEXT_PUBLIC_APP_URL` set to the public domain (used for metadataBase/canonical URLs).
- [ ] `.env.local` (or deployment env) contains all of the above; never commit secrets.

## 2. Database

- [ ] `pnpm db:migrate` applied in production.
- [ ] `pnpm db:seed` NOT run in production (or run only to a separate environment).
- [ ] Production data backed up (D1-style snapshot or `pg_dump`).
- [ ] Locality list reviewed: the `locations` table is the source of truth for Greater Kolkata localities; admin can add new localities via `/admin/locations`.

## 3. Build and verification

- [ ] `pnpm lint` clean.
- [ ] `pnpm typecheck` clean.
- [ ] `pnpm test` green (unit tests).
- [ ] `pnpm build` succeeds; `pnpm start` smoke pass (`pnpm build && pnpm smoke`).
- [ ] Playwright/browser smoke of key flows on the production URL: login (OTP), onboarding, search, interest → accept → chat, contact share, unmatch, photo upload (pending → admin approval), family invite/redeem, admin moderation, report/block, safety ticket.

## 4. Product correctness

- [ ] Bengali-first copy complete in both locales (`src/lib/i18n/bn.ts`, `en.ts`); no machine translation used for production copy.
- [ ] Brand tokens applied: Kajal Black `#080808`, Bright Mustard `#FFC400`, Sindoor Red `#C8102E`, Shankha White `#FFFDF5`; red only for controlled accents/errors.
- [ ] Wordmark SVG (final Alinur version) in `public/brand/`; গাঁটছড়া symbol still pending (temporary mark in use).
- [ ] Settlement compatibility logic verified: current locality vs intended post-marriage residence, preferred areas, 90-day reconfirmation.
- [ ] Privacy rules: photos hidden until human review; hidden profiles/profile visibility respected; no contact info shown unless shared via chat.

## 5. Trust and safety

- [ ] Anti-scam scanner tested (financial keywords produce reminders, not blocks).
- [ ] Report/block/unmatch available on profiles and chat; admin can resolve reports.
- [ ] Family-managed profile consent recorded (`consent_version` constant; currently `2026-12-draft`).
- [ ] Safety page emergency numbers (112 / 1930) correct for India.

## 6. Legal

- [ ] Legal pages reviewed by Indian counsel: `/legal/terms`, `/legal/privacy`, `/legal/guidelines`.
- [ ] Consent version finalized and updated in `src/app/actions/profile.ts` (`CONSENT_VERSION`).
- [ ] Play Store privacy policy requirements met (see `docs/packaging.md`).

## 7. Release assets

- [ ] Domain + HTTPS configured (required for Play Store).
- [ ] OG image, icons (192/512), maskable icon, apple-touch-icon present.
- [ ] Manifest and service worker deployed; service worker registration is production-only.
- [ ] `/offline` shell works without network.
- [ ] App store listing assets prepared (see `docs/packaging.md`).
