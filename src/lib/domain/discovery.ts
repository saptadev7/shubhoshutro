import {
  CASTES,
  DIETS,
  EDUCATION_LEVELS,
  EMPLOYMENT_TYPES,
  FAMILY_TYPES,
  HABITS,
  KOLKATA_ZONES,
  MARITAL_STATUSES,
  isOneOf,
  type Caste,
  type Diet,
  type EducationLevel,
  type EmploymentType,
  type FamilyType,
  type Habit,
  type KolkataZone,
  type MaritalStatus,
} from "./constants";
import {
  checkEligibility,
  computeCompatibility,
  hasKolkataPlan,
  passesVisibilityFilters,
  type MatchProfile,
  type MatchReason,
} from "./matching";
import { calculateAge } from "../format";

const DAY_MS = 24 * 60 * 60 * 1000;

export const DISCOVERY_PAGE_SIZE = 9;
/** Shared "new member" window for Home recommendations and counts. */
export const NEW_MEMBER_WINDOW_DAYS = 14;
export const HOME_RECOMMENDED_LIMIT = 6;
export const HOME_NEW_LIMIT = 3;
export const HOME_SAME_CITY_LIMIT = 3;

export const DISCOVERY_FILTER_IDS = [
  "F01",
  "F02",
  "F03",
  "F04",
  "F05",
  "F06",
  "F07",
  "F08",
  "F09",
  "F10",
  "F11",
  "F12",
  "F13",
  "F14",
  "F15",
  "F16",
  "F17",
  "F18",
  "F19",
  "F20",
] as const;
export type DiscoveryFilterId = (typeof DISCOVERY_FILTER_IDS)[number];

export const DISCOVERY_SORTS = ["best", "newest", "recent", "complete"] as const;
export type DiscoverySort = (typeof DISCOVERY_SORTS)[number];

export const ACTIVE_WINDOW_OPTIONS = [7, 30, 90] as const;
export type ActivityWindow = (typeof ACTIVE_WINDOW_OPTIONS)[number];

export const SETTLE_FILTERS = ["plan", "no_plan"] as const;
export type SettleFilter = (typeof SETTLE_FILTERS)[number];

export type DiscoveryFilters = {
  /** F01 keyword */
  q: string;
  /** F02 candidate age range */
  minAge: number | null;
  maxAge: number | null;
  /** F03 candidate height range (missing height always passes) */
  minHeightCm: number | null;
  maxHeightCm: number | null;
  /** F04 current-location zone */
  zone: KolkataZone | null;
  /** F05 current locality */
  locality: string | null;
  /** F06 canonical Kolkata plan */
  settle: SettleFilter | null;
  /** F07-F16 exact/typed attributes */
  marital: MaritalStatus | null;
  education: EducationLevel | null;
  occupation: string;
  employment: EmploymentType | null;
  diet: Diet | null;
  smoking: Habit | null;
  drinking: Habit | null;
  community: string;
  caste: Caste | null;
  familyType: FamilyType | null;
  /** F17 opt-in identity verification filter (never affects ranking) */
  verified: boolean;
  /** F18 at least one accessible approved photo */
  hasPhoto: boolean;
  /** F19 last active within N days */
  activeDays: ActivityWindow | null;
  /** F20 joined within N days */
  joinedDays: ActivityWindow | null;
  /** Ranking + pagination (not filters) */
  sort: DiscoverySort;
  page: number;
};

export const DEFAULT_DISCOVERY_FILTERS: DiscoveryFilters = {
  q: "",
  minAge: null,
  maxAge: null,
  minHeightCm: null,
  maxHeightCm: null,
  zone: null,
  locality: null,
  settle: null,
  marital: null,
  education: null,
  occupation: "",
  employment: null,
  diet: null,
  smoking: null,
  drinking: null,
  community: "",
  caste: null,
  familyType: null,
  verified: false,
  hasPhoto: false,
  activeDays: null,
  joinedDays: null,
  sort: "best",
  page: 1,
};

export type RawDiscoveryParams =
  | Record<string, string | string[] | undefined>
  | URLSearchParams;

function readParam(raw: RawDiscoveryParams, key: string): string {
  if (raw instanceof URLSearchParams) return raw.get(key) ?? "";
  const value = raw[key];
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function parseIntInRange(value: string, min: number, max: number): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number.parseInt(trimmed, 10);
  if (parsed < min || parsed > max) return null;
  return parsed;
}

function parseWindow(value: string): ActivityWindow | null {
  const parsed = parseIntInRange(value, 1, 3650);
  if (parsed === null || !(ACTIVE_WINDOW_OPTIONS as readonly number[]).includes(parsed)) return null;
  return parsed as ActivityWindow;
}

function parseEnum<T extends string>(value: string, values: readonly T[]): T | null {
  const trimmed = value.trim();
  return isOneOf(trimmed, values) ? trimmed : null;
}

/**
 * Canonical URL/saved-search parser. Invalid or unknown values are dropped and
 * every missing value falls back to its default. Legacy `sort=relevance` and
 * `settle=1` are accepted as aliases for `best` and `plan`.
 */
export function parseDiscoveryFilters(raw: RawDiscoveryParams): DiscoveryFilters {
  const q = readParam(raw, "q").trim().slice(0, 80);
  const occupation = readParam(raw, "occupation").trim().slice(0, 60);
  const community = readParam(raw, "community").trim().slice(0, 60);
  const settleRaw = readParam(raw, "settle").trim();
  const settle =
    settleRaw === "plan" || settleRaw === "1"
      ? "plan"
      : settleRaw === "no_plan"
        ? "no_plan"
        : null;
  const sortRaw = readParam(raw, "sort").trim();
  const sort: DiscoverySort =
    sortRaw === "" || sortRaw === "best" || sortRaw === "relevance"
      ? "best"
      : isOneOf(sortRaw, DISCOVERY_SORTS)
        ? sortRaw
        : "best";
  const page = parseIntInRange(readParam(raw, "page"), 1, 10000) ?? 1;

  return {
    q,
    minAge: parseIntInRange(readParam(raw, "minAge"), 18, 80),
    maxAge: parseIntInRange(readParam(raw, "maxAge"), 18, 80),
    minHeightCm: parseIntInRange(readParam(raw, "minHeight"), 100, 250),
    maxHeightCm: parseIntInRange(readParam(raw, "maxHeight"), 100, 250),
    zone: parseEnum(readParam(raw, "zone"), KOLKATA_ZONES),
    locality: readParam(raw, "locality").trim().slice(0, 64) || null,
    settle,
    marital: parseEnum(readParam(raw, "marital"), MARITAL_STATUSES),
    education: parseEnum(readParam(raw, "education"), EDUCATION_LEVELS),
    occupation,
    employment: parseEnum(readParam(raw, "employment"), EMPLOYMENT_TYPES),
    diet: parseEnum(readParam(raw, "diet"), DIETS),
    smoking: parseEnum(readParam(raw, "smoking"), HABITS),
    drinking: parseEnum(readParam(raw, "drinking"), HABITS),
    community,
    caste: parseEnum(readParam(raw, "caste"), CASTES),
    familyType: parseEnum(readParam(raw, "familyType"), FAMILY_TYPES),
    verified: readParam(raw, "verified").trim() === "1",
    hasPhoto: readParam(raw, "hasPhoto").trim() === "1",
    activeDays: parseWindow(readParam(raw, "active")),
    joinedDays: parseWindow(readParam(raw, "joined")),
    sort,
    page,
  };
}

/** Canonical query params. Defaults are omitted; `page` is only emitted when requested. */
export function discoveryFiltersToSearchParams(
  filters: DiscoveryFilters,
  options: { includePage?: boolean } = {},
): Record<string, string> {
  const params: Record<string, string> = {};
  if (filters.q) params.q = filters.q;
  if (filters.minAge !== null) params.minAge = String(filters.minAge);
  if (filters.maxAge !== null) params.maxAge = String(filters.maxAge);
  if (filters.minHeightCm !== null) params.minHeight = String(filters.minHeightCm);
  if (filters.maxHeightCm !== null) params.maxHeight = String(filters.maxHeightCm);
  if (filters.zone) params.zone = filters.zone;
  if (filters.locality) params.locality = filters.locality;
  if (filters.settle) params.settle = filters.settle;
  if (filters.marital) params.marital = filters.marital;
  if (filters.education) params.education = filters.education;
  if (filters.occupation) params.occupation = filters.occupation;
  if (filters.employment) params.employment = filters.employment;
  if (filters.diet) params.diet = filters.diet;
  if (filters.smoking) params.smoking = filters.smoking;
  if (filters.drinking) params.drinking = filters.drinking;
  if (filters.community) params.community = filters.community;
  if (filters.caste) params.caste = filters.caste;
  if (filters.familyType) params.familyType = filters.familyType;
  if (filters.verified) params.verified = "1";
  if (filters.hasPhoto) params.hasPhoto = "1";
  if (filters.activeDays !== null) params.active = String(filters.activeDays);
  if (filters.joinedDays !== null) params.joined = String(filters.joinedDays);
  if (filters.sort !== "best") params.sort = filters.sort;
  if (options.includePage && filters.page > 1) params.page = String(filters.page);
  return params;
}

/** Query string for links; page is omitted unless `includePage` is true. */
export function toDiscoveryQueryString(
  filters: DiscoveryFilters,
  options: { includePage?: boolean } = {},
): string {
  return new URLSearchParams(discoveryFiltersToSearchParams(filters, options)).toString();
}

/** Number of active filters (sort and page excluded). */
export function countActiveDiscoveryFilters(filters: DiscoveryFilters): number {
  return Object.keys(discoveryFiltersToSearchParams(filters, { includePage: false })).filter(
    (key) => key !== "sort",
  ).length;
}

/**
 * Allowlist-only saved-search validation. Accepts unknown JSON, keeps only
 * canonical string values understood by the parser, and persists canonical keys
 * without sort/page. Invalid values and unknown keys are silently discarded.
 */
export function sanitizeSavedSearchParams(input: unknown): Record<string, string> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const strings: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (typeof value === "string") strings[key] = value;
  }
  const parsed = parseDiscoveryFilters(strings);
  return discoveryFiltersToSearchParams(parsed, { includePage: false });
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function withinWindow(date: Date | undefined, today: Date, days: ActivityWindow): boolean {
  if (!date) return false;
  return today.getTime() - date.getTime() <= days * DAY_MS;
}

/** Returns every F-filter that failed, in canonical order. Used for diagnostics/tests. */
export function failedDiscoveryFilterIds(
  candidate: MatchProfile,
  filters: DiscoveryFilters,
  today: Date = new Date(),
  overrides: { hasPhoto?: boolean; verified?: boolean } = {},
): DiscoveryFilterId[] {
  const failed: DiscoveryFilterId[] = [];
  const age = calculateAge(candidate.dateOfBirth, today);

  if (filters.q) {
    const needle = normalize(filters.q);
    const haystack = [
      candidate.displayName,
      candidate.occupation,
      candidate.employer,
      candidate.institution,
      candidate.community,
      candidate.caste,
      candidate.about,
      candidate.currentCity,
      candidate.locationName,
      candidate.locationNameBn,
      ...(candidate.interests ?? []),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(needle)) failed.push("F01");
  }

  if (
    (filters.minAge !== null && age < filters.minAge) ||
    (filters.maxAge !== null && age > filters.maxAge)
  ) {
    failed.push("F02");
  }

  if (candidate.heightCm !== null) {
    if (filters.minHeightCm !== null && candidate.heightCm < filters.minHeightCm) failed.push("F03");
    else if (filters.maxHeightCm !== null && candidate.heightCm > filters.maxHeightCm) failed.push("F03");
  }

  if (filters.zone && candidate.zone !== filters.zone) failed.push("F04");
  if (filters.locality && candidate.currentLocalityId !== filters.locality) failed.push("F05");
  if (filters.settle === "plan" && !hasKolkataPlan(candidate)) failed.push("F06");
  if (filters.settle === "no_plan" && hasKolkataPlan(candidate)) failed.push("F06");
  if (filters.marital && candidate.maritalStatus !== filters.marital) failed.push("F07");
  if (filters.education && candidate.qualification !== filters.education) failed.push("F08");

  if (filters.occupation) {
    const wanted = normalize(filters.occupation);
    if (!candidate.occupation || !normalize(candidate.occupation).includes(wanted)) failed.push("F09");
  }

  if (filters.employment && candidate.employmentType !== filters.employment) failed.push("F10");
  if (filters.diet && candidate.diet !== filters.diet) failed.push("F11");
  if (filters.smoking && candidate.smoking !== filters.smoking) failed.push("F12");
  if (filters.drinking && candidate.drinking !== filters.drinking) failed.push("F13");

  if (filters.community) {
    const wanted = normalize(filters.community);
    if (!candidate.community || !normalize(candidate.community).startsWith(wanted)) failed.push("F14");
  }

  if (filters.caste && candidate.caste !== filters.caste) failed.push("F15");
  if (filters.familyType && candidate.familyType !== filters.familyType) failed.push("F16");

  if (filters.verified && !(overrides.verified ?? candidate.verified ?? false)) failed.push("F17");
  if (filters.hasPhoto && !(overrides.hasPhoto ?? candidate.hasPhoto ?? false)) failed.push("F18");
  if (filters.activeDays !== null && !withinWindow(candidate.lastActiveAt, today, filters.activeDays)) {
    failed.push("F19");
  }
  if (filters.joinedDays !== null && !withinWindow(candidate.createdAt, today, filters.joinedDays)) {
    failed.push("F20");
  }

  return failed;
}

export type CandidateEvaluationMode = "list" | "detail";

export type CandidateEvaluationOptions = {
  mode?: CandidateEvaluationMode;
  filters?: DiscoveryFilters;
  today?: Date;
  /** Dynamic access context resolved by the data layer. */
  blocked?: boolean;
  hiddenByViewer?: boolean;
  audienceAllowed?: boolean;
  hasPhoto?: boolean;
  verified?: boolean;
};

export type CandidateEvaluation = {
  /** Passes hard eligibility + opt-in strict preference gates. */
  eligible: boolean;
  /** Blocked by restricted-profile visibility (all restricted in list mode; failing owner gate in detail). */
  restricted: boolean;
  /** Final visibility for the requested mode after filters. */
  visible: boolean;
  score: number;
  reasons: MatchReason[];
  failedFilterIds: DiscoveryFilterId[];
};

/**
 * Canonical ordered discovery evaluation:
 * L1 access gates -> L2 mutual hard eligibility -> L3 strict preferences ->
 * L4 restricted visibility -> L5 Discover filters -> L6 score/ranking.
 *
 * In list mode every restricted-visibility profile is excluded before filters and
 * totals. In detail mode a restricted profile is allowed only when the owner's own
 * saved hard-preference rules accept the viewer.
 */
export function evaluateCandidate(
  viewer: MatchProfile,
  candidate: MatchProfile,
  options: CandidateEvaluationOptions = {},
): CandidateEvaluation {
  const mode = options.mode ?? "list";
  const today = options.today ?? new Date();
  const hidden = {
    eligible: false,
    restricted: false,
    visible: false,
    score: 0,
    reasons: [] as MatchReason[],
    failedFilterIds: [] as DiscoveryFilterId[],
  };

  // L1 — access gates that are intrinsic/session-supplied.
  if (candidate.status !== "approved") return hidden;
  if (candidate.visibility === "hidden") return hidden;
  if (candidate.availability && candidate.availability !== "actively_looking") return hidden;
  if (viewer.profileId === candidate.profileId) return hidden;
  if (viewer.gender === candidate.gender) return hidden;
  if (options.blocked || options.hiddenByViewer) return hidden;
  if (options.audienceAllowed === false) return hidden;

  // Restricted profiles never appear in list results, counts or recommendation slots.
  if (mode === "list" && candidate.visibility === "restricted") {
    const compatibility = computeCompatibility(viewer, candidate, today);
    return {
      eligible: compatibility.eligible,
      restricted: true,
      visible: false,
      score: compatibility.score,
      reasons: compatibility.reasons,
      failedFilterIds: [],
    };
  }

  // Detail mode: access gates + restricted owner gate only. Mutual preferences do
  // not hide a directly opened profile; they only affect the compatibility display.
  if (mode === "detail") {
    const restricted =
      candidate.visibility === "restricted" && !passesVisibilityFilters(candidate, viewer);
    const compatibility = computeCompatibility(viewer, candidate, today);
    return {
      eligible: compatibility.eligible,
      restricted,
      visible: !restricted,
      score: compatibility.score,
      reasons: compatibility.reasons,
      failedFilterIds: [],
    };
  }

  // L2 + L3 — mutual hard eligibility plus opt-in strict viewer preferences.
  if (!checkEligibility(viewer, candidate, today)) return hidden;
  const compatibility = computeCompatibility(viewer, candidate, today);
  if (!compatibility.eligible) return hidden;

  // L5 — Discover session filters (after eligibility and restricted removal).
  const failedFilterIds = options.filters
    ? failedDiscoveryFilterIds(candidate, options.filters, today, {
        hasPhoto: options.hasPhoto,
        verified: options.verified,
      })
    : [];

  return {
    eligible: true,
    restricted: false,
    visible: failedFilterIds.length === 0,
    score: compatibility.score,
    reasons: compatibility.reasons,
    failedFilterIds,
  };
}

export type RankableCandidate = {
  profileId: string;
  score: number;
  lastActiveAt?: Date;
  completeness?: number;
  createdAt?: Date;
};

function time(value: Date | undefined): number {
  return value instanceof Date ? value.getTime() : 0;
}

function compareId(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/**
 * Deterministic comparator for every sort mode. `profileId` ascending is the
 * final tie-breaker everywhere, including pagination.
 */
export function compareDiscoveryCandidates(
  sort: DiscoverySort,
  a: RankableCandidate,
  b: RankableCandidate,
): number {
  if (sort === "newest") {
    return time(b.createdAt) - time(a.createdAt) || compareId(a.profileId, b.profileId);
  }
  if (sort === "recent") {
    return time(b.lastActiveAt) - time(a.lastActiveAt) || compareId(a.profileId, b.profileId);
  }
  if (sort === "complete") {
    return (
      (b.completeness ?? 0) - (a.completeness ?? 0) ||
      b.score - a.score ||
      compareId(a.profileId, b.profileId)
    );
  }
  // best: score -> recent activity -> completeness -> newest -> id
  return (
    b.score - a.score ||
    time(b.lastActiveAt) - time(a.lastActiveAt) ||
    (b.completeness ?? 0) - (a.completeness ?? 0) ||
    time(b.createdAt) - time(a.createdAt) ||
    compareId(a.profileId, b.profileId)
  );
}

export function sortDiscoveryCandidates<T extends RankableCandidate>(
  items: readonly T[],
  sort: DiscoverySort,
): T[] {
  return [...items].sort((a, b) => compareDiscoveryCandidates(sort, a, b));
}

export type DiscoveryPage<T> = {
  items: T[];
  total: number;
  totalPages: number;
  page: number;
};

/** Stable pagination. Out-of-range pages clamp to the last page. */
export function paginateDiscoveryCandidates<T>(
  items: readonly T[],
  page: number,
  pageSize: number = DISCOVERY_PAGE_SIZE,
): DiscoveryPage<T> {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, Math.trunc(page) || 1), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total,
    totalPages,
    page: safePage,
  };
}

export type HomeCandidateMeta = RankableCandidate & {
  settlementAreaIds: string[];
  zone: KolkataZone | null;
};

export type HomeViewerMeta = {
  settlementAreaIds: string[];
  preferredAreaIds: string[];
  zone: KolkataZone | null;
};

export type HomeSections<T> = {
  recommended: T[];
  newMembers: T[];
  newCount: number;
  sameCityPlan: T[];
};

/**
 * Home sections share one deterministic ranking, one 14-day new-member window,
 * and never repeat a profile across sections.
 */
export function buildHomeSections<T>(
  items: readonly T[],
  select: (item: T) => HomeCandidateMeta,
  viewer: HomeViewerMeta,
  today: Date = new Date(),
): HomeSections<T> {
  const ranked = [...items].sort((a, b) =>
    compareDiscoveryCandidates("best", select(a), select(b)),
  );
  const metaById = new Map<string, HomeCandidateMeta>();
  for (const item of items) {
    const meta = select(item);
    metaById.set(meta.profileId, meta);
  }

  const recommended = ranked.slice(0, HOME_RECOMMENDED_LIMIT);
  const used = new Set(recommended.map((item) => select(item).profileId));

  const cutoff = today.getTime() - NEW_MEMBER_WINDOW_DAYS * DAY_MS;
  const newCount = items.filter((item) => {
    const createdAt = select(item).createdAt;
    return Boolean(createdAt && createdAt.getTime() >= cutoff && createdAt.getTime() <= today.getTime());
  }).length;

  const newMembers = ranked
    .filter((item) => {
      const meta = select(item);
      return (
        !used.has(meta.profileId) &&
        Boolean(meta.createdAt && meta.createdAt.getTime() >= cutoff && meta.createdAt.getTime() <= today.getTime())
      );
    })
    .sort((a, b) => compareDiscoveryCandidates("newest", select(a), select(b)))
    .slice(0, HOME_NEW_LIMIT);
  for (const item of newMembers) used.add(select(item).profileId);

  const viewerAreas = new Set([...viewer.settlementAreaIds, ...viewer.preferredAreaIds]);
  const sameCityPlan = ranked
    .filter((item) => {
      const meta = metaById.get(select(item).profileId);
      if (!meta || used.has(meta.profileId)) return false;
      return (
        meta.settlementAreaIds.some((areaId) => viewerAreas.has(areaId)) ||
        Boolean(viewer.zone && meta.zone === viewer.zone)
      );
    })
    .slice(0, HOME_SAME_CITY_LIMIT);

  return { recommended, newMembers, newCount, sameCityPlan };
}
