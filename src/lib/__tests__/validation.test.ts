import { describe, expect, it } from "vitest";
import {
  isPhotoVisibility,
  isVisibility,
  isValidDateOfBirth,
  messageSchema,
  parsePreferencesFromForm,
  phoneSchema,
  preferencesSchema,
  profilePayloadSchema,
  reportSchema,
  supportTicketSchema,
  validateProfileForReview,
} from "@/lib/validation";

describe("phoneSchema", () => {
  it("accepts and normalises Indian mobiles", () => {
    expect(phoneSchema.parse("+91 98300 00001")).toBe("9830000001");
    expect(phoneSchema.parse("09830000001")).toBe("9830000001");
  });

  it("rejects invalid numbers", () => {
    expect(phoneSchema.safeParse("12345").success).toBe(false);
    expect(phoneSchema.safeParse("5830000001").success).toBe(false);
  });
});

describe("preferencesSchema", () => {
  const valid = {
    minAge: 25,
    maxAge: 32,
    minHeightCm: null,
    maxHeightCm: null,
    maritalStatuses: ["never_married"],
    educationLevels: [],
    occupations: [],
    preferredAreaIds: [],
    settlementRequired: true,
    dietPreferences: [],
    communityPreferences: [],
    castePreferences: [],
    familyExpectations: "",
    otherExpectations: "",
  };

  it("accepts a valid preference payload", () => {
    const parsed = preferencesSchema.parse(valid);
    expect(parsed.minAge).toBe(25);
    expect(parsed.settlementRequired).toBe(true);
  });

  it("rejects inverted age and height ranges", () => {
    expect(preferencesSchema.safeParse({ ...valid, minAge: 36, maxAge: 30 }).success).toBe(false);
    expect(preferencesSchema.safeParse({ ...valid, minHeightCm: 180, maxHeightCm: 160 }).success).toBe(false);
  });

  it("requires at least one marital status", () => {
    expect(preferencesSchema.safeParse({ ...valid, maritalStatuses: [] }).success).toBe(false);
  });
});

describe("parsePreferencesFromForm", () => {
  it("parses repeatable fields, commas and checkbox state", () => {
    const form = new FormData();
    form.set("minAge", "26");
    form.set("maxAge", "33");
    form.set("minHeightCm", "155");
    form.set("maxHeightCm", "");
    form.append("maritalStatuses", "never_married");
    form.append("maritalStatuses", "divorced");
    form.append("educationLevels", "master");
    form.append("occupations", "Doctor, Engineer");
    form.append("occupations", "Teacher");
    form.append("preferredAreaIds", "loc-1");
    form.append("preferredAreaIds", "  ");
    form.append("preferredAreaIds", "loc-2");
    form.set("settlementRequired", "on");
    form.append("dietPreferences", "vegetarian");
    form.append("communityPreferences", "Kayastha, Baidya");
    form.set("familyExpectations", "  We value time together.  ");
    form.set("otherExpectations", "");

    const parsed = parsePreferencesFromForm(form);
    expect(parsed).not.toBeNull();
    expect(parsed!.minAge).toBe(26);
    expect(parsed!.maxAge).toBe(33);
    expect(parsed!.minHeightCm).toBe(155);
    expect(parsed!.maxHeightCm).toBeNull();
    expect(parsed!.maritalStatuses).toEqual(["never_married", "divorced"]);
    expect(parsed!.educationLevels).toEqual(["master"]);
    expect(parsed!.occupations).toEqual(["Doctor", "Engineer", "Teacher"]);
    expect(parsed!.preferredAreaIds).toEqual(["loc-1", "loc-2"]);
    expect(parsed!.settlementRequired).toBe(true);
    expect(parsed!.dietPreferences).toEqual(["vegetarian"]);
    expect(parsed!.communityPreferences).toEqual(["Kayastha", "Baidya"]);
    expect(parsed!.familyExpectations).toBe("We value time together.");
  });

  it("returns null when validation fails", () => {
    const form = new FormData();
    form.set("minAge", "40");
    form.set("maxAge", "30");
    // no marital statuses either
    expect(parsePreferencesFromForm(form)).toBeNull();
  });

  it("defaults ages when fields are missing", () => {
    const form = new FormData();
    form.append("maritalStatuses", "never_married");
    const parsed = parsePreferencesFromForm(form);
    expect(parsed!.minAge).toBe(24);
    expect(parsed!.maxAge).toBe(34);
    expect(parsed!.settlementRequired).toBe(false);
  });
});

describe("isValidDateOfBirth", () => {
  it("accepts real past dates only", () => {
    expect(isValidDateOfBirth("1996-02-29")).toBe(true);
    expect(isValidDateOfBirth("1995-02-29")).toBe(false);
    expect(isValidDateOfBirth("1996-13-01")).toBe(false);
    expect(isValidDateOfBirth("2999-01-01")).toBe(false);
    expect(isValidDateOfBirth("10-03-1998")).toBe(false);
  });
});

describe("profilePayloadSchema + validateProfileForReview", () => {
  function payload(overrides: Record<string, unknown> = {}) {
    return {
      displayName: "Ananya",
      fullName: "Ananya Chatterjee",
      dateOfBirth: "1998-03-10",
      gender: "female",
      heightCm: 162,
      maritalStatus: "never_married",
      community: "Kayastha",
      about: "I am a software engineer from Salt Lake who loves reading, music and long walks by the lake.",
      livesInKolkata: true,
      currentLocalityId: "loc-salt-lake",
      currentCity: "",
      hometownCity: "Kolkata",
      willingToSettleInKolkata: true,
      settlementTimeline: "already_in_kolkata",
      settlementAreaIds: ["loc-salt-lake"],
      workLocation: "Sector V",
      openToRelocateWithinKolkata: true,
      qualification: "master",
      institution: "Jadavpur University",
      occupation: "Software engineer",
      employer: "Infosys",
      employmentType: "private_job",
      incomeRange: "10_20l",
      familyType: "nuclear",
      familyIntro: "We are a small, close-knit family based in Salt Lake who value education and kindness.",
      fatherOccupation: "Retired teacher",
      motherOccupation: "Homemaker",
      siblings: "One brother",
      familyLocation: "Salt Lake",
      diet: "non_vegetarian",
      smoking: "never",
      drinking: "never",
      interests: ["Reading", "Reading", "Music"],
      lifestyle: "",
      religiousPractices: "",
      preferences: {
        minAge: 27,
        maxAge: 35,
        minHeightCm: null,
        maxHeightCm: null,
        maritalStatuses: ["never_married"],
        educationLevels: ["bachelor"],
        occupations: [],
        preferredAreaIds: ["loc-salt-lake"],
        settlementRequired: true,
        dietPreferences: ["vegetarian"],
        communityPreferences: [],
        castePreferences: [],
        familyExpectations: "",
        otherExpectations: "",
      },
      ...overrides,
    };
  }

  it("normalises payloads and de-duplicates interests", () => {
    const parsed = profilePayloadSchema.parse(payload());
    expect(parsed.interests).toEqual(["Reading", "Music"]);
    expect(parsed.drinking).toBe("never");
    expect(validateProfileForReview(parsed)).toEqual({ valid: true, fields: [] });
  });

  it("reports missing review fields", () => {
    const parsed = profilePayloadSchema.parse(
      payload({
        about: "Too short",
        heightCm: null,
        qualification: null,
        occupation: null,
        familyType: null,
        familyIntro: "short",
        diet: null,
        interests: [],
        settlementAreaIds: [],
        institution: "",
        employer: "",
        employmentType: null,
        fatherOccupation: null,
        motherOccupation: null,
        siblings: null,
        smoking: null,
        hometownCity: null,
      }),
    );
    const result = validateProfileForReview(parsed);
    expect(result.valid).toBe(false);
    expect(result.fields).toEqual(
      expect.arrayContaining([
        "heightCm",
        "about",
        "qualification",
        "occupation",
        "familyType",
        "familyIntro",
        "diet",
        "interests",
        "settlementAreaIds",
        "institution",
        "employer",
        "employmentType",
        "fatherOccupation",
        "motherOccupation",
        "siblings",
        "smoking",
        "hometownCity",
      ]),
    );
  });

  it("keeps only a small set of sensitive extras optional", () => {
    const parsed = profilePayloadSchema.parse(
      payload({
        caste: null,
        incomeRange: null,
        workLocation: null,
        gotra: null,
        rashi: null,
        nakshatra: null,
        manglikStatus: null,
        birthTime: null,
        birthPlace: null,
        lifestyle: "",
        religiousPractices: "",
      }),
    );
    expect(validateProfileForReview(parsed)).toEqual({ valid: true, fields: [] });
  });

  it("enforces legal minimum age by gender", () => {
    const youngMan = profilePayloadSchema.parse(
      payload({ gender: "male", dateOfBirth: "2007-01-01", preferences: { ...payload().preferences } }),
    );
    expect(validateProfileForReview(youngMan).fields).toContain("dateOfBirth");

    const adultMan = profilePayloadSchema.parse(
      payload({ gender: "male", dateOfBirth: "1994-01-01", preferences: { ...payload().preferences } }),
    );
    expect(validateProfileForReview(adultMan).fields).not.toContain("dateOfBirth");
  });

  it("requires either a Kolkata locality or an outside city", () => {
    const outsideMissingCity = profilePayloadSchema.parse(
      payload({ livesInKolkata: false, currentLocalityId: null, currentCity: "" }),
    );
    expect(validateProfileForReview(outsideMissingCity).fields).toContain("currentCity");

    const outsideWithCity = profilePayloadSchema.parse(
      payload({ livesInKolkata: false, currentLocalityId: null, currentCity: "Bengaluru" }),
    );
    expect(validateProfileForReview(outsideWithCity).fields).not.toContain("currentCity");
  });
});

describe("smaller schemas", () => {
  it("validates reports and requires a known category", () => {
    expect(
      reportSchema.safeParse({ reportedProfileId: "p1", category: "fake_profile", details: "" }).success,
    ).toBe(true);
    expect(
      reportSchema.safeParse({ reportedProfileId: "p1", category: "not_real", details: "" }).success,
    ).toBe(false);
  });

  it("validates chat messages and support tickets", () => {
    expect(messageSchema.safeParse({ body: "  hello  " }).data?.body).toBe("hello");
    expect(messageSchema.safeParse({ body: "   " }).success).toBe(false);

    expect(
      supportTicketSchema.safeParse({ category: "safety", subject: "Help", message: "Please help me." }).success,
    ).toBe(true);
    expect(
      supportTicketSchema.safeParse({ category: "safety", subject: "H", message: "short" }).success,
    ).toBe(false);
  });

  it("guards visibility helpers", () => {
    expect(isVisibility("restricted")).toBe(true);
    expect(isVisibility("public")).toBe(false);
    expect(isPhotoVisibility("connections")).toBe(true);
    expect(isPhotoVisibility("everyone")).toBe(false);
  });
});
