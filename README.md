# Shubhoshutro (শুভসূত্র)

**Shubhoshutro** is a Kolkata-first matrimonial platform for Hindu Bengalis. It is free during launch (no payments, subscriptions, boosts, paid visibility or payment gateway).

- **Product name (EN):** Shubhoshutro
- **Product name (BN):** শুভসূত্র
- **Tagline:** Two lives. One city. A shared future.

## Overview

Members create profiles, set partner preferences and settlement plans (current locality vs intended post-marriage residence in the Greater Kolkata area), discover matches through transparent preference-based scoring, express interest, accept/decline, and once mutually interested, use a free private text-only chat. Contact sharing (phone number) is opt-in per conversation. Photos start as `pending` and are only displayed after human review. Safety features include report/block/unmatch, an anti-scam message scanner, family-managed profiles with revocable manager invites, support tickets, and an admin/moderator area.

The product model, workflows, and design decisions are documented in [docs/research.md](docs/research.md). Operational checklists live in [docs/launch-checklist.md](docs/launch-checklist.md); PWA/Play Store packaging notes in [docs/packaging.md](docs/packaging.md); legal review status in [docs/legal-review.md](docs/legal-review.md).

## Tech stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript (strict)
- **Styling:** Tailwind CSS v4 + design-system primitives in `src/components/ui`
- **Database:** Drizzle ORM over PostgreSQL in production; embedded PGlite locally (`DATABASE_URL` unset)
- **Auth:** email/password + email verification, Google OAuth (with password-proven linking), mandatory mobile OTP at the end of onboarding (2Factor / MSG91 / Twilio; demo mode locally); HMAC-signed session tokens in HTTP-only cookies (`ss_session`, `ss_locale`)
- **Validation:** zod schemas in `src/lib/validation.ts`
- **Icons:** lucide-react; Radix primitives for dialogs/menus/selects
- **Tests:** Vitest (unit tests for matching, safety, validation, formatting) plus an end-to-end smoke script (`pnpm smoke`)

Fonts: Inter (English UI), Noto Sans Bengali (Bengali UI), Noto Serif Bengali (editorial headings). The wordmark is the supplied Alinur-based SVG (`public/brand/`); the গাঁটছড়া knot symbol is in `public/icons/mark.svg` and rebuilt across all app icons and `public/og-image.png` via `scripts/build-brand-assets.mts`.

## Getting started

Prerequisites: Node.js 20+ and pnpm 11 (`packageManager: "pnpm@11.5.3"`).

```bash
pnpm install
pnpm setup        # apply migrations + seed demo data
pnpm dev
```

Open <http://localhost:3000>. In development, demo mode is on: use the demo login buttons on `/login` (member `Ananya` / `Saptarshi`, admin `9000000000`) with demo OTP `123456`.

## Commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start the dev server |
| `pnpm build` | Production build (Turbopack) |
| `pnpm start` | Start the production server |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest unit tests |
| `pnpm db:generate` | Generate a Drizzle migration |
| `pnpm db:migrate` | Apply migrations (Postgres or PGlite) |
| `pnpm db:seed` | Seed demo data |
| `pnpm smoke` | Build-dependent E2E smoke test (requires a production build) |

## Environment variables

Copy `.env.example` to `.env.local` (or export in the shell).

| Variable | Required | Description |
| --- | --- | --- |
| `AUTH_SECRET` | production | Secret for signing session tokens. Required when `NODE_ENV=production`. |
| `DATABASE_URL` | production | PostgreSQL connection string. When unset, local PGlite (`.data/pglite`) is used. |
| `DEMO_MODE` | no | `"true"`/`"false"`; defaults to on outside production, off in production. |
| `DEMO_OTP_CODE` | no | Override the demo OTP (default `123456`). |
| `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`, `MSG91_SENDER_ID` | no | MSG91 credentials; when all three are set, real OTP SMS is sent instead of demo OTP. |
| `MSG91_OTP_VAR` | no | Template variable for the OTP (default `OTP`). |
| `AADHAAR_VERIFICATION_ENABLED` | no | Optional identity verification, enabled by default. Set `"false"` to disable the feature (home reminder and verification actions are hidden/rejected; the Verification & privacy settings page stays with an explanatory notice). |
| `AADHAAR_DEMO_MODE` | no | Overrides whether verification runs in demo mode. Defaults to demo mode while no UIDAI credentials are configured (`123456` OTP, any valid 12-digit number, no real UIDAI request). |
| `UIDAI_CLIENT_ID`, `UIDAI_CLIENT_SECRET`, `UIDAI_API_URL` | no | Real UIDAI e-KYC provider credentials. Do not enable until a lawful verification route is confirmed by Indian counsel. |
| `PGLITE_DATA_DIR` | no | PGlite data directory (default `.data/pglite`). |
| `NEXT_PUBLIC_APP_URL` | no | Public app URL, used for `metadataBase` and canonical URLs. |
| `WORDMARK_SOURCE`, `TEMP` | no | Used by `scripts/build-brand-assets.mts` to rebuild wordmark assets. |

## Optional Aadhaar / identity verification (demo by default)

Aadhaar verification is an **optional trust feature**, never required for general access
(browsing, matching, interests, shortlisting, chat without contact numbers). Members can verify
from **Profile -> Verification & privacy -> Aadhaar verification** at any time; the onboarding
flow ends at mobile OTP and goes straight to `/home`.

- **Demo mode** is on while no UIDAI credentials are configured: any valid 12-digit Aadhaar
  number works with OTP `123456`, and no real UIDAI request is made.
- **Disable on instruction** with `AADHAAR_VERIFICATION_ENABLED=false` (the home reminder and
  verify actions are hidden/rejected; the settings page remains with an explanatory notice).
- **Consent & data minimisation:** consent is recorded (`identityVerificationConsentAt`) before
  OTP; Aadhaar numbers/documents are never stored, exported, shown in biodata or shown on public
  surfaces. Only a verified boolean/status is shared.
- **Visibility preference** (separate from `profiles.visibility`): new members are `undecided`
  (visible to everyone as before). The first home visit shows a dismissible reminder; choosing
  "এখন নয়" opens an explicit choice between `all_members` and `non_verified_only`. Nothing is
  auto-applied. The two-way audience rule (`canDiscover` in `src/lib/domain/verification.ts`)
  is enforced in discover/home pool, profile detail, media, conversations, messages, interests,
  shortlist, recently viewed and shared biodata links.
- **Contact-number chat gate:** sharing/viewing phone numbers in chat still requires Aadhaar
  verification; this is a requirement of that one feature, disclosed in the UI (`+91` OTP is
  still India-only for mobile verification).
- **Before enabling the real provider:** confirm a lawful verification route and consent wording
  with Indian counsel (UIDAI/DPDP requirements; do not reuse any other entity's permissions).

## Project structure

```
src/
  app/                 App Router routes (public, (app) member area, admin, API routes)
  components/
    ui/                Design-system primitives (buttons, forms, cards, dialogs, action forms)
    app/               Shared member/admin components (profile cards, chat, dialogs, photo manager)
    onboarding/        Onboarding wizard
    brand/             Logo/wordmark helpers
  lib/
    i18n/              bn/en dictionaries + client i18n provider
    domain/            Constants, matching, safety logic
    data/              DB access helpers (access control, chat, notify)
    validation.ts      zod schemas and form parsing
  db/                  Drizzle schema + DB client (Postgres or PGlite)
scripts/               seed, migrate, smoke test, brand asset build
public/                Static assets (brand, icons, manifest, service worker, OG image)
docs/                 Research, launch, packaging and legal review notes
```

## Testing

Unit tests (Vitest): `pnpm test` — matching, safety, validation, formatting, onboarding/biodata and verification (audience rules, reminder lifecycle, demo-mode toggle).

End-to-end smoke test: `pnpm build && pnpm smoke`. It starts the production server on port 3417 (override with `SMOKE_PORT`), creates short-lived sessions for the seeded demo accounts, and probes public/member/manager/admin routes and API endpoints. Temporary sessions and the temporary manager row are removed afterwards; database data is otherwise untouched.

## Launch checklist notes

- Brand icons (`public/icons/icon.svg`, `maskable.svg`, PNGs, `src/app/icon.png`) and `public/og-image.png` are generated from `public/icons/mark.svg`.
- Legal pages (`/legal/*`) and consent (`2026-12-v1`) should be reviewed by Indian counsel before opening public registration.
- Production SMS (2Factor + TRAI DLT), custom domain DNS, and Play Store / TWA SHA-256 fingerprint (`public/.well-known/assetlinks.json`) require live account credentials.

## Production deployment

Production targets **Hostinger KVM 2 + Coolify** with **Neon PostgreSQL**, **Resend**, **Cloudflare R2** (private profile photos) and **2Factor Business OTP**. The repo includes a standalone `Dockerfile`, a `/api/health` endpoint, automatic `pnpm db:migrate` on container start, `pnpm media:to-r2` for moving existing photos to R2, and `pnpm backup:db` for scheduled `pg_dump` → R2 backups.

See [docs/deploy-hostinger-coolify.md](docs/deploy-hostinger-coolify.md) for the full runbook: Cloudflare DNS, VPS hardening, Coolify setup, environment variables, Neon, R2, Resend, Google OAuth, 2Factor/DLT, backups/monitoring and the cutover checklist.
