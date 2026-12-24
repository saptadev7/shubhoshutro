# Legal Review Notes

Status: **draft — requires Indian counsel review before production**.

The app currently ships placeholder legal content in `src/lib/legal-content.ts` (used by `/legal/[slug]` → terms, privacy, guidelines). Do not submit to any store until reviewed.

## Items requiring counsel review

1. **Terms of Use** (`/legal/terms`) — eligibility (age of consent in India, e.g. 18), account responsibilities, acceptable conduct, prohibited activity, liability limitations, dispute resolution, governing law (India).
2. **Privacy Policy** (`/legal/privacy`) — what data is collected (phone, profile fields, chat content, photos), lawful basis (consent, legitimate use), retention, third-party sharing (MSG91 for OTP delivery), user rights (access, correction, deletion), children's data (none targeted).
3. **Community Guidelines** (`/legal/guidelines`) — anti-scam/fraud rules, harassment, prohibited content, reporting and block/unmatch behavior.
4. **Consent version** — `CONSENT_VERSION = "2026-12-draft"` in `src/app/actions/profile.ts`. Finalize the version string and ensure family-managed profile consent uses the reviewed text.
5. **Disclaimer** — the service is a matrimonial platform, not an employment/legal/financial service; no warranties; "free during launch" claim wording.
6. **Regulatory checkboxes for store listing** — Play Store requires a privacy policy URL; Apple requires privacy nutrition labels (data collected: location (approximate/indeterminate), photos, messages, identifiers).

## Known draft markers

- `CONSENT_VERSION` is `"2026-12-draft"`.
- Legal docs contain placeholder/draft wording (see `src/lib/legal-content.ts`).
- The final গাঁটছড়া symbol and brand assets should be confirmed with the designer before store submission.
