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

## Optional Aadhaar verification (demo mode enabled)

- The member app ships with an **optional** Aadhaar/identity verification feature in demo mode
  (no UIDAI credentials configured; demo OTP `123456`). It is off-switchable via
  `AADHAAR_VERIFICATION_ENABLED=false` on instruction and is not required for general access.
- Before enabling any real UIDAI/Aadhaar provider, counsel should confirm: lawful basis and
  informed, recorded consent; a genuinely available alternative route (no denial of service for
  refusal where an alternative exists); data minimisation (no Aadhaar number, document or photo
  stored, exported, shown in biodata or exposed publicly — only a verified status/boolean); the
  UIDAI/DPDP notice and retention rules; and whether the chosen provider route is permitted for
  this entity.
- **Do not rely on any other platform's (e.g. Matrimony.com's) UIDAI permission or workflow.**
- The chat contact-number gate (sharing/viewing phone numbers in chat requires verification)
  must stay disclosed as a requirement of that one feature, not a general access restriction.
- Visibility preference copy: clicking "এখন নয়" on the home reminder opens an explicit choice
  (`all_members` / `non_verified_only`) with recorded confirmation; no preference is ever
  auto-applied. Review the Bengali/English notice wording here and in
  `src/components/app/visibility-choice.tsx` and `src/components/app/aadhaar-verification-form.tsx`.

## Known draft markers

- `CONSENT_VERSION` is `"2026-12-draft"`.
- Legal docs contain placeholder/draft wording (see `src/lib/legal-content.ts`).
- The final গাঁটছড়া symbol and brand assets should be confirmed with the designer before store submission.
