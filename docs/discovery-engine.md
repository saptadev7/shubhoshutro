# Discovery Engine (Shubhoshutro)

This document describes the canonical discovery/filtering engine used by Home, Discover, saved searches, profile detail access, and media access.

## Scope and parity

- **Home** (`src/app/(app)/home/page.tsx`) and **Discover** (`src/app/(app)/discover/page.tsx`) both source candidates from `getCandidatePool()` (`src/lib/data/access.ts`).
- **Profile detail** (`src/app/(app)/profiles/[id]/page.tsx`) applies the same intrinsic access gates (approved, not hidden, actively looking, not blocked/hidden, two-way audience rule) and the same restricted-profile owner gate (`passesVisibilityFilters`) before showing a profile.
- **Media route** (`src/app/api/media/[id]/route.ts`) applies availability/visibility/audience/block-hide gates and the restricted owner gate before serving a photo.
- **Saved searches** store only canonical, allowlisted Discover params (`sanitizeSavedSearchParams` in `src/lib/domain/discovery.ts`, used by `src/app/actions/discover.ts`).

## Canonical filter IDs (F01–F20)

All Discover session filters are defined in `DISCOVERY_FILTER_IDS` and evaluated by `failedDiscoveryFilterIds()` in canonical order:

| ID | Query param | Meaning | Notes |
|---|---|---|---|
| F01 | `q` | Keyword | Case-insensitive substring match over name, occupation, employer, institution, community, caste, about, city, location name (en/bn), interests. Max 80 chars. |
| F02 | `minAge`, `maxAge` | Candidate age range | Age computed from DOB at evaluation time. |
| F03 | `minHeight`, `maxHeight` | Candidate height (cm) | **Viewer/session filter only.** Missing candidate height passes. |
| F04 | `zone` | Current Kolkata zone | Exact match against candidate current location zone. |
| F05 | `locality` | Current locality id | Exact match against candidate current locality id. |
| F06 | `settle` | Kolkata settlement plan | `plan` = has Kolkata plan (`livesInKolkata`, willing to settle, already settled, or has settlement areas). `no_plan` = no such plan. Legacy `settle=1` parses as `plan`. |
| F07 | `marital` | Marital status | Exact enum match. |
| F08 | `education` | Education level | Exact enum match. |
| F09 | `occupation` | Occupation text | Case-insensitive substring match; max 60 chars. |
| F10 | `employment` | Employment type | Exact enum match. |
| F11 | `diet` | Diet | Exact enum match. |
| F12 | `smoking` | Smoking habit | Exact enum match. |
| F13 | `drinking` | Drinking habit | Exact enum match. |
| F14 | `community` | Community text | Case-insensitive prefix match; max 60 chars. |
| F15 | `caste` | Caste | Exact enum match. |
| F16 | `familyType` | Family type | Exact enum match. |
| F17 | `verified=1` | Identity verified only | Opt-in filter. **Never affects ranking score.** Uses Aadhaar identity verification state. |
| F18 | `hasPhoto=1` | Has accessible approved photo | Opt-in filter. |
| F19 | `active` | Active within N days | Allowed windows: `7`, `30`, `90`. |
| F20 | `joined` | Joined within N days | Allowed windows: `7`, `30`, `90`. |

Not filters/ranking inputs: `sort`, `page`.

## Parsing and saved-search schema

`parseDiscoveryFilters()` accepts URLSearchParams/record input and returns a full `DiscoveryFilters` object with defaults. Invalid/unknown values are dropped.

Defaults:
- text/enum filters: empty/null
- booleans: `false`
- `sort`: `best` (`relevance` accepted as alias)
- `page`: `1`

`discoveryFiltersToSearchParams()` emits canonical keys only; defaults are omitted; `page` is emitted only when `includePage` is true.

`savedSearchParamsSchema` (`src/lib/validation.ts`) accepts a record of string values; `sanitizeSavedSearchParams()` then allowlists/parses and re-serializes canonical keys (no `sort`, no `page`). Unknown keys and invalid values are discarded.

## Evaluation order

`evaluateCandidate()` (`src/lib/domain/discovery.ts`) is the canonical ordered evaluator.

### List mode (`mode: "list"`, Home/Discover)

1. **L1 Access gates (intrinsic/session):** candidate must be approved, not hidden, actively looking, not self, opposite gender; not blocked, not hidden by viewer; audience allowed by two-way rule.
2. **L2 Mutual hard eligibility:** `checkEligibility()` enforces age preference match (both ways), marital-status preference (both ways), settlement-required rule (both ways), viewer height bounds, and viewer strict preferences (L3 inside eligibility).
3. **L3 Strict preferences (opt-in, viewer-side):** only when `viewer.preferences.strictPreferences` is true; empty preferences never exclude. Enforced fields: education levels, occupations, diet, caste, preferred areas. (Community preferences are not used.)
4. **L4 Restricted visibility:** restricted profiles are **excluded from lists/counts/recommendation slots**.
5. **L5 Discover session filters:** F01–F20 are applied after eligibility/restricted removal. A failing filter hides the candidate from results but the candidate was already eligible.
6. **L6 Score/ranking:** `computeCompatibility()` score is used for ordering.

### Detail mode (`mode: "detail"`)

- Applies L1 access gates.
- For restricted profiles, applies the **owner’s own saved hard-preference rules** (`passesVisibilityFilters`): always hard = age range, marital status, settlement-required, owner’s height range (missing viewer height passes). Strict-only owner rules (education/occupation/diet/caste/preferred areas) apply only when the owner enabled `strictPreferences`.
- Mutual viewer/candidate preference mismatch does not hide a directly opened profile; it only affects compatibility display.

## Preference behavior

- Stored in `profile_preferences` (`src/db/schema.ts`).
- `strictPreferences` (boolean, default `false`) is opt-in. Migration: `drizzle/0011_add_strict_preferences.sql`.
- Legacy `communityPreferences` column remains in DB for data preservation but is not read/written by active matching, validation, or UI.

## Ranking weights and reasons

`computeCompatibility()` (`src/lib/domain/matching.ts`) scores eligible candidates only:

| Component | Points |
|---|---:|
| Settlement plan match | 30 |
| Age fit | 20 |
| Education match | 15 |
| Profession/occupation match | 15 |
| Lifestyle/diet/habit compatibility | 10 |
| Other (same locality/area/settlement-area overlap) | 10 |
| **Total** | **100** |

Reasons are returned for settlement, age, education, profession, lifestyle, and area (used by UI; age reason is commonly de-emphasized in cards).

## Sorting and tie-breakers

`compareDiscoveryCandidates()` is deterministic. Final tie-breaker is always `profileId` ascending.

| Sort | Query | Order |
|---|---|---|
| Best match | `sort=best` (default) | score desc, lastActiveAt desc, completeness desc, createdAt desc, profileId asc |
| Newest | `sort=newest` | createdAt desc, profileId asc |
| Recently active | `sort=recent` | lastActiveAt desc, profileId asc |
| Most complete | `sort=complete` | completeness desc, score desc, profileId asc |

`relevance` is accepted as a legacy alias for `best`.

## Pagination

`paginateDiscoveryCandidates()` uses a stable page size (Discover uses 9). Out-of-range pages clamp to the last page. Totals/counts are computed from the visible, filtered, sorted candidate set.

## Home sections

`buildHomeSections()` uses one deterministic best-match ranking and one 14-day "new member" window (`NEW_MEMBER_WINDOW_DAYS = 14`):

- **Recommended:** top 6 by Best Match.
- **New members:** up to 3, created within 14 days, not already in Recommended, ordered by Newest.
- **Same city plan:** up to 3, not already used, sharing a preferred/settlement area or zone with the viewer.
- **newCount:** number of candidates created within the 14-day window (before section dedupe).

No profile repeats across Home sections.

## Restricted visibility

- `visibility = hidden`: never visible (except owner/staff contexts where explicitly allowed by route logic).
- `visibility = restricted`: excluded from Discover/Home lists, totals, and recommendation slots. Direct profile detail/media access is allowed only when the owner’s own saved hard-preference rules accept the viewer (`passesVisibilityFilters`), with strict-only checks controlled by the owner’s `strictPreferences`.
- `availability != actively_looking`: excluded from discovery lists and direct discovery-style access.
