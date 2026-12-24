# Shubhoshutro — Research Notes

This document records the research that shaped the product, workflows, and design decisions. It is a working document: update it as research findings are incorporated or new findings arrive.

## 1. Goal and non-goals

**Goal:** a production-quality, free-during-launch matrimonial platform for Hindu Bengalis in the Kolkata / Greater Kolkata area, usable as a Play Store web app (PWA) and later as a native TWA.

**Non-goals (v1):**
- No payments, subscriptions, boosts, paid visibility, or payment gateway.
- No AI-generated match scores or opaque compatibility scores. Matching is transparent, preference-based, and explainable.
- No machine translation for production copy. Bengali-first UI with an English toggle; all copy lives in `src/lib/i18n/en.ts` and `src/lib/i18n/bn.ts`.
- No attachments, clickable links, photos in chat, or voice in chat. Chat is text-only.

## 2. Product model and workflows

Implemented flows (see route map in `README.md`):

1. **Auth** — phone OTP (MSG91) or demo mode; sessions are HMAC-signed tokens stored in HTTP-only cookies (`ss_session`).
2. **Onboarding** — profile creation (name, gender, religion, community, DOB, height, marital status, diet, habits, education, employment, income, family details) plus partner preferences (age range, height range, marital status, education, occupation) and settlement fields.
3. **Discovery / search** — filter by preferences, locality, settlement timeline, gender, status; results are scored with `computeCompatibility` and every candidate carries a human-readable "why" (match reasons). Saved searches exist.
4. **Interests** — express interest on an approved profile; withdraw; respond to received interests (accept / decline).
5. **Match** — mutual interest creates a connection and a conversation. Both sides can unmatch, block, or report.
6. **Chat** — text-only, polling via `GET /api/conversations/[id]/messages?after=`. Contact sharing is a separate opt-in message kind (`kind: "contact"`); each user shares their own number once per conversation.
7. **Family-managed profiles** — an adult owner holds the account and consent; a revocable manager invite grants limited permissions (`edit_profile`, `shortlist`). Managers may edit the profile and manage the shortlist; interests, accept/decline, chat, and contact sharing remain owner-only.
8. **Admin / moderator** — review pending profiles and photos, handle reports (with optional suspension of the reported profile), manage locations (add/activate/pause — localities are admin-managed, not hard-coded), support tickets, user roles, and an audit log.

## 3. The Kolkata settlement compatibility differentiator

Research on how Bengali matrimonial decisions actually work in the Kolkata area found that the decisive question is not "do you both live in Kolkata today?" but "**where will you both live after marriage?**"

Implemented model (schema fields on `profiles`):

- `livesInKolkata`, `currentLocalityId` (current locality; localities come from the admin-managed `locations` table, seeded with 106 entries covering Greater Kolkata zones: south, central, north, Howrah, Salt Lake, New Town, Greater Kolkata).
- `willingToSettleInKolkata`, `settlementTimeline` (`already_in_kolkata`, `within_6_months`, `within_1_year`, `after_marriage`, `exploring`), and `settlementAreaIds` (preferred post-marriage areas).
- `openToRelocateWithinKolkata`.

Matching compares the viewer's current locality against the candidate's intended post-marriage residence, lists compatible and incompatible zones/areas in the explanation, and surfaces the settlement question on the home/dashboard ("reconfirm settlement every 90 days" via `lastSettlementConfirmedAt`).

## 4. Matching and transparency

- `computeCompatibility` produces a score and a list of reasons (age fit, marital status, height, education, occupation, diet, habits, settlement/area overlap, locality overlap).
- `passesVisibilityFilters` enforces profile visibility (`visible | restricted | hidden`) and photo visibility (`all | connections | hidden`).
- Hidden/draft/suspended/rejected profiles never appear in discovery.

## 5. Trust and safety

- Phone verification (OTP) where performed; human photo review before display (photos are `pending` until an admin approves them; max 6 photos, 5 MB, JPG/PNG/WebP).
- Report (category + message), block, unmatch.
- Anti-scam scanner on chat text: adds a warning/reminder without auto-blocking; unsafe keywords are recorded (`flagReason`).
- Emergency strip on the safety page (112 / 1930), safety tips, and support tickets with admin resolution notes.
- Consent records for family-managed profiles (`consent_version` constant; currently `2026-12-draft`, see `docs/legal-review.md`).

## 6. Design and brand

- Colors: Kajal Black `#080808`, Bright Mustard `#FFC400`, Sindoor Red `#C8102E`, Shankha White `#FFFDF5`.
- Primary CTA: mustard background with black text; red reserved for controlled accents (errors, destructive actions).
- No gradients, no hearts, no cartoon couples, no generic wedding-logo clichés.
- Typography: Inter (English), Noto Sans Bengali (Bengali UI), Noto Serif Bengali (editorial headings).
- Bengali is the default locale; the language switcher (`ss_locale` cookie) toggles `bn`/`en`.

## 7. PWA scope (v1)

- Manifest at `/manifest.webmanifest`; service worker registration is production-only (`src/components/pwa-registrar.tsx`).
- Offline shell at `/offline`. Authenticated pages/API are never cached.
- Shared assets: `/sw.js`, `/og-image.png`, icons.

## 8. Open research / follow-ups

- Final গাঁটছড়া symbol (not supplied; temporary knot mark in use).
- Real MSG91 credentials and a production domain.
- Legal review of the legal pages and consent version.
- Play Store listing assets and TWA packaging (see `docs/packaging.md`).
