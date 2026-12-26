import { describe, expect, it } from "vitest";
import { memberEntryPath } from "@/lib/onboarding";
import { biodataHasAllCoreSections, buildBiodataModel } from "@/lib/biodata";
import { biodataFileSlug, renderBiodataHtml } from "@/lib/biodata-html";

import type { profilePreferences, profiles } from "@/db/schema";

type ProfileRecord = typeof profiles.$inferSelect;
type PrefsRecord = typeof profilePreferences.$inferSelect;

describe("memberEntryPath", () => {
  it("never sends an unfinished onboarding to mobile verification", () => {
    expect(memberEntryPath({ hasProfile: false, onboardingCompleted: false, phoneVerified: false })).toBe("/onboarding");
    expect(memberEntryPath({ hasProfile: true, onboardingCompleted: false, phoneVerified: false })).toBe("/onboarding");
    expect(memberEntryPath({ hasProfile: true, onboardingCompleted: false, phoneVerified: true })).toBe("/onboarding");
  });

  it("sends completed but unverified members to mobile verification", () => {
    expect(memberEntryPath({ hasProfile: true, onboardingCompleted: true, phoneVerified: false })).toBe(
      "/onboarding?step=verify-mobile",
    );
  });

  it("sends fully ready members to home", () => {
    expect(memberEntryPath({ hasProfile: true, onboardingCompleted: true, phoneVerified: true })).toBe("/home");
  });
});

function profileFixture(overrides: Record<string, unknown> = {}): ProfileRecord {
  return {
    id: "profile-1",
    displayName: "Ananya",
    fullName: "Ananya Chatterjee",
    dateOfBirth: "1998-03-10",
    gender: "female",
    heightCm: 162,
    maritalStatus: "never_married",
    caste: "kayastha",
    about: "I love reading and music.",
    livesInKolkata: true,
    currentLocalityId: "loc-1",
    currentCity: "Kolkata",
    currentState: "West Bengal",
    currentCountry: "India",
    currentDistrict: "Kolkata",
    currentNeighbourhood: "Salt Lake",
    currentPostalCode: "700091",
    hometownCity: "Kolkata",
    hometownState: "West Bengal",
    hometownCountry: "India",
    willingToSettleInKolkata: true,
    settlementIntention: "yes_definitely",
    settlementTimeline: "already_in_kolkata",
    settlementAreaIds: ["loc-1"],
    workLocation: "Sector V",
    openToRelocateWithinKolkata: true,
    qualification: "master",
    institution: "Jadavpur University",
    occupation: "Software engineer",
    employer: "Infosys",
    employmentType: "private_job",
    incomeRange: "10_20l",
    familyType: "nuclear",
    familyIntro: "A small close-knit family.",
    fatherOccupation: "Retired teacher",
    motherOccupation: "Homemaker",
    siblings: "One brother",
    familyLocation: "Salt Lake",
    diet: "non_vegetarian",
    smoking: "never",
    drinking: "never",
    interests: ["Reading", "Music"],
    lifestyle: "Simple and quiet.",
    religiousPractices: "Daily puja.",
    gotra: "Kashyap",
    rashi: "Simha",
    nakshatra: "Rohini",
    manglikStatus: "non_manglik",
    birthTime: "06:45",
    birthPlace: "Kolkata",
    ...overrides,
  } as unknown as ProfileRecord;
}

function prefsFixture(overrides: Record<string, unknown> = {}): PrefsRecord {
  return {
    minAge: 27,
    maxAge: 35,
    minHeightCm: 165,
    maxHeightCm: 185,
    maritalStatuses: ["never_married"],
    educationLevels: ["master"],
    occupations: ["Engineer"],
    preferredAreaIds: ["loc-1"],
    settlementRequired: true,
    dietPreferences: ["vegetarian"],
    communityPreferences: ["Kayastha"],
    castePreferences: ["kayastha"],
    familyExpectations: "Close family bonds.",
    otherExpectations: "Kind and honest.",
    ...overrides,
  } as unknown as PrefsRecord;
}

describe("biodata builder", () => {
  const model = buildBiodataModel({
    profile: profileFixture(),
    prefs: prefsFixture(),
    locations: [
      { id: "loc-1", name: "Salt Lake", nameBn: "সল্টলেক" },
    ],
    locale: "en",
  });

  it("contains every core section", () => {
    expect(biodataHasAllCoreSections(model)).toBe(true);
  });

  it("includes the full set of profile and preference fields", () => {
    const flat = model.sections.flatMap((section) => section.rows.map((row) => `${row.label}=${row.value}`)).join("\n");
    for (const expected of [
      "Ananya Chatterjee",
      "1998-03-10",
      "Kayastha",
      "Jadavpur University",
      "Infosys",
      "Simple and quiet.",
      "Daily puja.",
      "Kashyap",
      "Rohini",
      "06:45",
      "Close family bonds.",
      "Kind and honest.",
      "Engineer",
      "Kayastha",
    ]) {
      expect(flat).toContain(expected);
    }
    expect(model.sections.map((section) => section.id)).toEqual([
      "personal",
      "residence",
      "kolkata",
      "career",
      "family",
      "lifestyle",
      "horoscope",
      "preferences",
    ]);
  });

  it("renders a self-contained escaped HTML document", () => {
    const html = renderBiodataHtml(buildBiodataModel({
      profile: profileFixture({ displayName: "<Ananya & Co>" }),
      prefs: prefsFixture(),
      locations: [],
      locale: "en",
    }));
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("&lt;Ananya &amp; Co&gt;");
    expect(html).not.toContain("<Ananya & Co>");
    expect(html).toContain("window.print()");
  });

  it("creates safe download slugs", () => {
    expect(biodataFileSlug("Ananya Chatterjee")).toBe("ananya-chatterjee");
    expect(biodataFileSlug("অনন্যা")).toBe("profile");
  });
});
