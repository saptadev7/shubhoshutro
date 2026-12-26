import { describe, expect, it } from "vitest";
import {
  MATCH_WEIGHTS,
  checkEligibility,
  computeCompatibility,
  computeCompleteness,
  hasKolkataPlan,
  passesVisibilityFilters,
  type MatchPreferences,
  type MatchProfile,
} from "@/lib/domain/matching";

const TODAY = new Date("2026-06-01T06:00:00Z");

function prefs(overrides: Partial<MatchPreferences> = {}): MatchPreferences {
  return {
    minAge: 24,
    maxAge: 34,
    minHeightCm: null,
    maxHeightCm: null,
    maritalStatuses: ["never_married"],
    educationLevels: [],
    occupations: [],
    preferredAreaIds: [],
    settlementRequired: false,
    dietPreferences: [],

    castePreferences: [],
    ...overrides,
  };
}

function profile(overrides: Partial<MatchProfile> = {}): MatchProfile {
  return {
    profileId: "p1",
    gender: "female",
    dateOfBirth: "1998-03-10", // 28 on TODAY
    maritalStatus: "never_married",
    status: "approved",
    visibility: "visible",
    livesInKolkata: true,
    willingToSettleInKolkata: true,
    settlementTimeline: "already_in_kolkata",
    zone: "salt_lake",
    currentLocalityId: "loc-salt-lake",
    settlementAreaIds: ["loc-salt-lake"],
    qualification: "master",
    occupation: "Software engineer",
    community: "Kayastha",
    caste: "kayastha",
    diet: "non_vegetarian",
    smoking: "never",
    drinking: "never",
    heightCm: 162,
    preferences: prefs({ minAge: 27, maxAge: 36 }),
    ...overrides,
  };
}

const groom = profile({
  profileId: "m1",
  gender: "male",
  dateOfBirth: "1994-08-20", // 31 on TODAY
  zone: "salt_lake",
  currentLocalityId: "loc-bidhannagar",
  settlementAreaIds: ["loc-salt-lake", "loc-new-town"],
  occupation: "Product designer",
  qualification: "bachelor",
  heightCm: 176,
  preferences: prefs(),
});

describe("hasKolkataPlan", () => {
  it("is true when living in or willing to settle in Kolkata", () => {
    expect(hasKolkataPlan(profile())).toBe(true);
    expect(hasKolkataPlan(profile({ livesInKolkata: false, willingToSettleInKolkata: true }))).toBe(true);
    expect(hasKolkataPlan(profile({ livesInKolkata: false, willingToSettleInKolkata: false }))).toBe(false);
  });
});

describe("checkEligibility", () => {
  it("accepts opposite-gender approved adults with compatible age preferences", () => {
    expect(checkEligibility(profile(), groom, TODAY)).toBe(true);
  });

  it("rejects self and same-gender candidates", () => {
    const p = profile();
    expect(checkEligibility(p, p, TODAY)).toBe(false);
    expect(checkEligibility(profile(), profile({ profileId: "p2" }), TODAY)).toBe(false);
  });

  it("rejects unapproved or hidden candidates", () => {
    expect(checkEligibility(profile(), { ...groom, status: "pending" }, TODAY)).toBe(false);
    expect(checkEligibility(profile(), { ...groom, visibility: "hidden" }, TODAY)).toBe(false);
  });

  it("rejects candidates outside the legal age or mutual age range", () => {
    const minor = { ...groom, dateOfBirth: "2007-01-01" }; // 19 on TODAY
    expect(checkEligibility(profile(), minor, TODAY)).toBe(false);
    const tooOld = { ...groom, dateOfBirth: "1988-01-01" }; // 38
    expect(checkEligibility(profile(), tooOld, TODAY)).toBe(false);
    const narrow = profile({ preferences: prefs({ minAge: 30, maxAge: 33 }) });
    expect(checkEligibility(narrow, { ...groom, dateOfBirth: "1992-01-01" }, TODAY)).toBe(false);
  });

  it("requires mutual marital status acceptance", () => {
    const divorced = { ...groom, maritalStatus: "divorced" as const };
    expect(checkEligibility(profile(), divorced, TODAY)).toBe(false);
    const open = profile({ preferences: prefs({ maritalStatuses: ["never_married", "divorced"] }) });
    const strictGroom = { ...divorced, preferences: prefs() };
    expect(checkEligibility(open, strictGroom, TODAY)).toBe(true);
    const wantsDivorcedOnly = { ...divorced, preferences: prefs({ maritalStatuses: ["divorced"] }) };
    expect(checkEligibility(open, wantsDivorcedOnly, TODAY)).toBe(false);
  });

  it("enforces settlement requirement in both directions", () => {
    const noPlanGroom = {
      ...groom,
      livesInKolkata: false,
      willingToSettleInKolkata: false,
      settlementTimeline: "exploring" as const,
    };
    expect(checkEligibility(profile(), noPlanGroom, TODAY)).toBe(true);
    const strictViewer = profile({ preferences: prefs({ settlementRequired: true }) });
    expect(checkEligibility(strictViewer, noPlanGroom, TODAY)).toBe(false);
    const noPlanViewer = profile({
      livesInKolkata: false,
      willingToSettleInKolkata: false,
      preferences: prefs(),
    });
    const strictGroom = { ...groom, preferences: prefs({ settlementRequired: true }) };
    expect(checkEligibility(noPlanViewer, strictGroom, TODAY)).toBe(false);
  });

  it("applies viewer height bounds only when candidate height is known", () => {
    const tallPref = profile({ preferences: prefs({ minHeightCm: 180 }) });
    expect(checkEligibility(tallPref, groom, TODAY)).toBe(false);
    expect(checkEligibility(tallPref, { ...groom, heightCm: null }, TODAY)).toBe(true);
    const shortPref = profile({ preferences: prefs({ maxHeightCm: 150 }) });
    expect(checkEligibility(shortPref, groom, TODAY)).toBe(false);
  });
});

describe("passesVisibilityFilters", () => {
  it("lets everyone through when visible and nobody when hidden", () => {
    expect(passesVisibilityFilters(profile(), groom)).toBe(true);
    expect(passesVisibilityFilters(profile({ visibility: "hidden" }), groom)).toBe(false);
  });

  it("restricts restricted profiles to matching preferences", () => {
    const restricted = profile({
      visibility: "restricted",
      preferences: prefs({
        strictPreferences: true,
        educationLevels: ["master", "doctorate"],
        occupations: ["doctor"],
        dietPreferences: ["vegetarian"],
        settlementRequired: true,
      }),
    });
    expect(passesVisibilityFilters(restricted, groom)).toBe(false);
    const doctor = profile({
      ...groom,
      qualification: "doctorate",
      occupation: "Doctor",
      diet: "vegetarian",
      livesInKolkata: false,
      willingToSettleInKolkata: true,
    });
    expect(passesVisibilityFilters(restricted, doctor)).toBe(true);
  });
});

describe("computeCompatibility", () => {
  it("returns ineligible with zero score for suspended candidates", () => {
    expect(computeCompatibility(profile(), { ...groom, status: "suspended" }, TODAY)).toEqual({
      eligible: false,
      score: 0,
      reasons: [],
    });
  });

  it("awards settlement weight when both have a Kolkata plan and names the reason", () => {
    const result = computeCompatibility(profile(), groom, TODAY);
    expect(result.eligible).toBe(true);
    expect(result.reasons).toContain("settlementSame");
    expect(result.score).toBeGreaterThanOrEqual(MATCH_WEIGHTS.settlement + MATCH_WEIGHTS.age);
  });

  it("never exceeds 100 and is deterministic", () => {
    const a = computeCompatibility(profile(), groom, TODAY);
    const b = computeCompatibility(profile(), groom, TODAY);
    expect(a).toEqual(b);
    expect(a.score).toBeLessThanOrEqual(100);
    expect(a.score).toBe(100);
  });

  it("explains preference-driven reasons only when preferences exist", () => {
    const plain = computeCompatibility(profile(), groom, TODAY);
    expect(plain.reasons).not.toContain("education");
    expect(plain.reasons).not.toContain("profession");
    // Both members stated matching smoking/drinking habits, so lifestyle is explained.
    expect(plain.reasons).toContain("lifestyle");
    expect(plain.reasons).toContain("area");

    const withPrefs = profile({
      preferences: prefs({
        educationLevels: ["bachelor"],
        occupations: ["designer"],
        dietPreferences: ["non_vegetarian"],
      }),
    });
    const rich = computeCompatibility(withPrefs, groom, TODAY);
    expect(rich.reasons).toEqual(expect.arrayContaining(["education", "profession", "lifestyle", "area"]));
    expect(rich.score).toBe(100);
  });

  it("scores lower when preferences miss and the plan differs", () => {
    const viewer = profile({
      livesInKolkata: false,
      willingToSettleInKolkata: true,
      settlementTimeline: "within_1_year",
      zone: "howrah",
      settlementAreaIds: ["loc-howrah"],
      preferences: prefs({
        educationLevels: ["doctorate"],
        occupations: ["doctor"],
        dietPreferences: ["vegetarian"],
        preferredAreaIds: ["loc-behala"],
      }),
      community: "Baidya",
      diet: "vegetarian",
      smoking: "never",
      drinking: "never",
    });
    const result = computeCompatibility(viewer, groom, TODAY);
    expect(result.eligible).toBe(true);
    expect(result.reasons).toContain("settlement");
    expect(result.reasons).not.toContain("settlementSame");
    expect(result.reasons).not.toContain("education");
    expect(result.reasons).not.toContain("profession");
    // Diet preference (vegetarian) is not met by the non-vegetarian candidate.
    expect(result.reasons).not.toContain("lifestyle");
    expect(result.reasons).not.toContain("area");
    expect(result.score).toBe(MATCH_WEIGHTS.settlement + MATCH_WEIGHTS.age);
  });

  it("adds up to ten bonus points for shared area, zone and community", () => {
    // Same salt_lake zone (+3) and same Kayastha community (+2) but no shared area → +5.
    const viewer = profile({
      settlementAreaIds: ["loc-behala"],
      preferences: prefs({ preferredAreaIds: ["loc-behala"] }),
    });
    const result = computeCompatibility(
      viewer,
      { ...groom, settlementAreaIds: ["loc-salt-lake"], preferences: prefs() },
      TODAY,
    );
    expect(result.score).toBe(95);
    expect(result.reasons).not.toContain("area");
  });
});

describe("computeCompleteness", () => {
  const base = {
    displayName: "Ananya",
    dateOfBirth: "1998-03-10",
    gender: "female" as const,
    heightCm: 162,
    maritalStatus: "never_married" as const,
    about: "x".repeat(80),
    livesInKolkata: true,
    currentLocalityId: "loc-salt-lake",
    willingToSettleInKolkata: true,
    settlementAreaIds: ["loc-salt-lake"],
    qualification: "master" as const,
    institution: "Jadavpur University",
    occupation: "Software engineer",
    employer: "Infosys",
    familyType: "nuclear" as const,
    familyIntro: "y".repeat(40),
    diet: "non_vegetarian" as const,
    interests: ["reading"],
    photoCount: 1,
  };

  it("returns 100 for a fully complete profile", () => {
    expect(computeCompleteness(base)).toBe(100);
  });

  it("drops when key fields are missing", () => {
    expect(computeCompleteness({ ...base, about: "short" })).toBe(94);
    expect(computeCompleteness({ ...base, photoCount: 0 })).toBe(94);
  });

  it("keeps only gender and marital status when everything else is empty", () => {
    expect(
      computeCompleteness({
        ...base,
        displayName: "",
        dateOfBirth: "",
        heightCm: null,
        about: "",
        livesInKolkata: false,
        willingToSettleInKolkata: false,
        currentLocalityId: null,
        settlementAreaIds: [],
        qualification: null,
        institution: null,
        occupation: null,
        employer: null,
        familyType: null,
        familyIntro: "",
        diet: null,
        interests: [],
        photoCount: 0,
      }),
    ).toBe(11);
  });
});
