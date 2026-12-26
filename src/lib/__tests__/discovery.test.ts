import { describe, expect, it } from "vitest";
import {
  DEFAULT_DISCOVERY_FILTERS,
  evaluateCandidate,
  failedDiscoveryFilterIds,
  parseDiscoveryFilters,
  sanitizeSavedSearchParams,
  type DiscoveryFilters,
} from "@/lib/domain/discovery";
import {
  checkEligibility,
  passesVisibilityFilters,
  type MatchPreferences,
  type MatchProfile,
} from "@/lib/domain/matching";

const basePrefs = (overrides: Partial<MatchPreferences> = {}): MatchPreferences => ({
  minAge: 24,
  maxAge: 34,
  minHeightCm: null,
  maxHeightCm: null,
  maritalStatuses: ["never_married"],
  educationLevels: [],
  occupations: [],
  preferredAreaIds: [],
  strictPreferences: false,
  settlementRequired: false,
  dietPreferences: [],
  castePreferences: [],
  ...overrides,
});

const baseProfile = (overrides: Partial<MatchProfile> = {}): MatchProfile => ({
  profileId: "p1",
  gender: "female",
  dateOfBirth: "1998-03-10",
  maritalStatus: "never_married",
  status: "approved",
  visibility: "visible",
  livesInKolkata: true,
  willingToSettleInKolkata: true,
  settlementTimeline: "already_in_kolkata",
  zone: "salt_lake",
  currentLocalityId: "loc-sl",
  settlementAreaIds: ["loc-sl"],
  qualification: "master",
  occupation: "Software engineer",
  community: "Kayastha",
  caste: "kayastha",
  diet: "non_vegetarian",
  smoking: "never",
  drinking: "never",
  heightCm: 170,
  employmentType: "private_job",
  preferences: basePrefs(),
  ...overrides,
});

describe("parseDiscoveryFilters", () => {
  it("parses canonical filter values and defaults invalid values", () => {
    const filters = parseDiscoveryFilters({
      q: "Kolkata",
      minAge: "25",
      maxAge: "35",
      minHeight: "150",
      maxHeight: "190",
      zone: "salt_lake",
      locality: "loc-sl",
      settle: "plan",
      marital: "never_married",
      education: "master",
      occupation: "engineer",
      employment: "private_job",
      diet: "vegetarian",
      smoking: "never",
      drinking: "never",
      community: "Kayastha",
      caste: "kayastha",
      familyType: "nuclear",
      verified: "1",
      hasPhoto: "1",
      active: "7",
      joined: "30",
      sort: "newest",
      page: "2",
      bogus: "value",
    });

    expect(filters).toMatchObject({
      q: "Kolkata",
      minAge: 25,
      maxAge: 35,
      minHeightCm: 150,
      maxHeightCm: 190,
      zone: "salt_lake",
      locality: "loc-sl",
      settle: "plan",
      marital: "never_married",
      education: "master",
      occupation: "engineer",
      employment: "private_job",
      diet: "vegetarian",
      smoking: "never",
      drinking: "never",
      community: "Kayastha",
      caste: "kayastha",
      familyType: "nuclear",
      verified: true,
      hasPhoto: true,
      activeDays: 7,
      joinedDays: 30,
      sort: "newest",
      page: 2,
    });
    expect(parseDiscoveryFilters({ settle: "1" }).settle).toBe("plan");
    expect(parseDiscoveryFilters({ sort: "relevance" }).sort).toBe("best");
    expect(parseDiscoveryFilters({}).minAge).toBeNull();
  });
});

describe("saved search sanitization", () => {
  it("keeps only canonical string keys and canonical values", () => {
    const params = sanitizeSavedSearchParams({
      q: "Kolkata",
      bogus: "nope",
      minAge: 25,
      zone: "salt_lake",
      sort: "newest",
    });
    expect(params).toEqual({ q: "Kolkata", zone: "salt_lake", sort: "newest" });
  });
});

describe("failedDiscoveryFilterIds", () => {
  it("reports each F filter when its predicate fails", () => {
    const candidate = baseProfile({
      displayName: "Ananya",
      occupation: "Software engineer",
      community: "Kayastha",
      caste: "kayastha",
      familyType: "nuclear",
      heightCm: 170,
      lastActiveAt: new Date("2026-01-01T00:00:00Z"),
      createdAt: new Date("2026-01-01T00:00:00Z"),
    });
    const now = new Date("2026-12-26T00:00:00Z");
    const filters: DiscoveryFilters = {
      ...DEFAULT_DISCOVERY_FILTERS,
      q: "zzz",
      minAge: 40,
      minHeightCm: 180,
      zone: "north_kolkata",
      locality: "loc-other",
      settle: "no_plan",
      marital: "divorced",
      education: "doctorate",
      occupation: "doctor",
      employment: "business",
      diet: "vegan",
      smoking: "regularly",
      drinking: "regularly",
      community: "Baidya",
      caste: "brahmin",
      familyType: "joint",
      verified: true,
      hasPhoto: true,
      activeDays: 7,
      joinedDays: 7,
    };
    const failed = failedDiscoveryFilterIds(candidate, filters, now, {
      hasPhoto: false,
      verified: false,
    });
    expect(failed).toEqual([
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
    ]);
  });

  it("passes all filters when the candidate matches", () => {
    const candidate = baseProfile({
      displayName: "Kolkata Engineer",
      occupation: "Software engineer",
      community: "Kayastha",
      caste: "kayastha",
      familyType: "nuclear",
      heightCm: 170,
      verified: true,
      hasPhoto: true,
      lastActiveAt: new Date("2026-12-25T00:00:00Z"),
      createdAt: new Date("2026-12-25T00:00:00Z"),
    });
    const filters: DiscoveryFilters = {
      ...DEFAULT_DISCOVERY_FILTERS,
      q: "Kolkata Engineer",
      minAge: 18,
      maxAge: 80,
      minHeightCm: 150,
      maxHeightCm: 190,
      zone: "salt_lake",
      locality: "loc-sl",
      settle: "plan",
      marital: "never_married",
      education: "master",
      occupation: "engineer",
      employment: "private_job",
      diet: "non_vegetarian",
      smoking: "never",
      drinking: "never",
      community: "Kayastha",
      caste: "kayastha",
      familyType: "nuclear",
      verified: true,
      hasPhoto: true,
      activeDays: 7,
      joinedDays: 30,
    };
    expect(failedDiscoveryFilterIds(candidate, filters)).toEqual([]);
  });
});

describe("strict preferences and restricted visibility", () => {
  it("strict mode promotes selected preferences to hard gates; empty preferences never exclude", () => {
    const viewer = baseProfile({
      preferences: basePrefs({
        strictPreferences: true,
        educationLevels: ["master"],
      }),
    });
    const bachelor = baseProfile({ profileId: "p2", qualification: "bachelor", gender: "male" });
    expect(checkEligibility(viewer, bachelor)).toBe(false);

    const strictEmpty = baseProfile({
      profileId: "p2",
      gender: "male",
      preferences: basePrefs({ strictPreferences: true }),
    });
    expect(checkEligibility(viewer, strictEmpty)).toBe(true);

    const viewerSoft = baseProfile({
      preferences: basePrefs({ strictPreferences: false, educationLevels: ["master"] }),
    });
    expect(checkEligibility(viewerSoft, bachelor)).toBe(true);
  });

  it("missing candidate height passes viewer height bounds", () => {
    const viewer = baseProfile({
      preferences: basePrefs({ minHeightCm: 180, maxHeightCm: 200 }),
    });
    const unknown = baseProfile({ profileId: "p2", gender: "male", heightCm: null });
    expect(checkEligibility(viewer, unknown)).toBe(true);
    const short = baseProfile({ profileId: "p2", gender: "male", heightCm: 160 });
    expect(checkEligibility(viewer, short)).toBe(false);
  });

  it("restricted visibility uses the owner strict rules only", () => {
    const viewer = baseProfile({ profileId: "v1" });
    const restricted = baseProfile({
      profileId: "target",
      visibility: "restricted",
      preferences: basePrefs({
        educationLevels: ["master"],
        strictPreferences: true,
      }),
    });
    expect(passesVisibilityFilters(restricted, viewer)).toBe(true);

    const softRestricted = baseProfile({
      profileId: "target",
      visibility: "restricted",
      preferences: basePrefs({ educationLevels: ["master"] }),
    });
    expect(passesVisibilityFilters(softRestricted, viewer)).toBe(true);
  });
});

describe("evaluateCandidate", () => {
  it("removes restricted profiles from list mode but allows them in detail mode when the owner gate passes", () => {
    const viewer = baseProfile({ profileId: "v1" });
    const restricted = baseProfile({
      profileId: "target",
      gender: "male",
      visibility: "restricted",
      preferences: basePrefs({ strictPreferences: true, educationLevels: ["master"] }),
    });
    const list = evaluateCandidate(viewer, restricted, { mode: "list" });
    expect(list.visible).toBe(false);
    expect(list.restricted).toBe(true);

    const detail = evaluateCandidate(viewer, restricted, { mode: "detail" });
    expect(detail.visible).toBe(true);
    expect(detail.restricted).toBe(false);

    const bachelorViewer = baseProfile({ profileId: "v2", qualification: "bachelor" });
    const denied = evaluateCandidate(bachelorViewer, restricted, { mode: "detail" });
    expect(denied.visible).toBe(false);
    expect(denied.restricted).toBe(true);
  });

  it("applies Discover filters after eligibility and reports failed filter ids", () => {
    const viewer = baseProfile({ profileId: "v1" });
    const candidate = baseProfile({ profileId: "p2", gender: "male", displayName: "Someone Else" });
    const filters: DiscoveryFilters = { ...DEFAULT_DISCOVERY_FILTERS, q: "zzz" };
    const result = evaluateCandidate(viewer, candidate, { mode: "list", filters });
    expect(result.visible).toBe(false);
    expect(result.failedFilterIds).toEqual(["F01"]);
  });
});
