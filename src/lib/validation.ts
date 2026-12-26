import { z } from "zod";
import {
  DIETS,
  EDUCATION_LEVELS,
  EMPLOYMENT_TYPES,
  FAMILY_TYPES,
  GENDERS,
  HABITS,
  INCOME_RANGES,
  MANGLIK_STATUSES,
  MARITAL_STATUSES,
  PHOTO_VISIBILITIES,
  PROFILE_VISIBILITIES,
  SETTLEMENT_INTENTIONS,
  SETTLEMENT_TIMELINES,
  TICKET_CATEGORIES,
  REPORT_CATEGORIES,
  CASTES,
  CASTE_PREFERENCES,
  isOneOf,
} from "@/lib/domain/constants";
import { calculateAge, minLegalAge, normalizedPhone, isValidIndianMobile } from "@/lib/format";

const optionalText = (max: number) =>
  z
    .string()
    .max(max)
    .nullish()
    .transform((value) => {
      const trimmed = (value ?? "").trim();
      return trimmed.length > 0 ? trimmed : null;
    });

const optionalInt = (min: number, max: number) =>
  z
    .number()
    .int()
    .min(min)
    .max(max)
    .nullish()
    .transform((value) => value ?? null);

const optionalEnum = <T extends string>(values: readonly T[]) =>
  z
    .enum(values as [T, ...T[]])
    .nullish()
    .transform((value) => value ?? null);

export const preferencesSchema = z
  .object({
    minAge: z.coerce.number().int().min(18).max(70),
    maxAge: z.coerce.number().int().min(18).max(70),
    minHeightCm: optionalInt(120, 230),
    maxHeightCm: optionalInt(120, 230),
    maritalStatuses: z.array(z.enum(MARITAL_STATUSES)).min(1),
    educationLevels: z.array(z.enum(EDUCATION_LEVELS)).max(10),
    occupations: z.array(z.string().trim().min(1).max(60)).max(20),
    preferredAreaIds: z.array(z.string().min(1)).max(250),
    settlementRequired: z.boolean(),
    dietPreferences: z.array(z.enum(DIETS)).max(10),
    communityPreferences: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
    castePreferences: z.array(z.enum(CASTE_PREFERENCES as unknown as [string, ...string[]])).max(30).default([]),
    familyExpectations: z.string().trim().max(800).default(""),
    otherExpectations: z.string().trim().max(800).default(""),
  })
  .refine((value) => value.minAge <= value.maxAge, {
    message: "invalid_age_range",
    path: ["maxAge"],
  })
  .refine(
    (value) =>
      value.minHeightCm === null ||
      value.maxHeightCm === null ||
      value.minHeightCm <= value.maxHeightCm,
    { message: "invalid_height_range", path: ["maxHeightCm"] },
  );

export type PreferencesInput = z.input<typeof preferencesSchema>;
export type PreferencesData = z.output<typeof preferencesSchema>;

export const profilePayloadSchema = z.object({
  displayName: z.string().trim().max(50).default(""),
  fullName: z.string().max(100).nullish().transform((value) => (value ?? "").trim()),
  dateOfBirth: z.string().max(10).default(""),
  gender: z.enum(GENDERS),
  heightCm: optionalInt(100, 250),
  maritalStatus: z.enum(MARITAL_STATUSES),
  community: optionalText(60),
  caste: z.enum(CASTES).nullish().transform((v) => v ?? null),
  about: z.string().max(2000).nullish().transform((value) => (value ?? "").trim()),
  livesInKolkata: z.boolean().default(false),
  currentLocalityId: optionalText(64),
  currentCity: optionalText(80),
  currentState: optionalText(80),
  currentCountry: z.string().trim().max(80).default("India"),
  currentDistrict: optionalText(80),
  currentNeighbourhood: optionalText(80),
  currentPostalCode: optionalText(20),
  locationConfirmed: z.boolean().default(false),
  hometownCity: optionalText(80),
  hometownState: optionalText(80),
  hometownCountry: z.string().trim().max(80).default("India"),
  willingToSettleInKolkata: z.boolean().default(true),
  settlementIntention: z.enum(SETTLEMENT_INTENTIONS).default("yes_definitely"),
  settlementTimeline: z.enum(SETTLEMENT_TIMELINES).default("after_marriage"),
  settlementAreaIds: z.array(z.string().min(1)).max(250).default([]),
  workLocation: optionalText(120),
  openToRelocateWithinKolkata: z.boolean().default(true),
  qualification: optionalEnum(EDUCATION_LEVELS),
  institution: optionalText(120),
  occupation: optionalText(120),
  employer: optionalText(120),
  employmentType: optionalEnum(EMPLOYMENT_TYPES),
  incomeRange: optionalEnum(INCOME_RANGES),
  familyType: optionalEnum(FAMILY_TYPES),
  familyIntro: z.string().max(2000).nullish().transform((value) => (value ?? "").trim()),
  fatherOccupation: optionalText(120),
  motherOccupation: optionalText(120),
  siblings: optionalText(160),
  familyLocation: optionalText(120),
  diet: optionalEnum(DIETS),
  smoking: optionalEnum(HABITS),
  drinking: z.enum(HABITS).default("prefer_not_to_say"),
  interests: z
    .array(z.string().trim().min(1).max(40))
    .max(20)
    .default([])
    .transform((values) => Array.from(new Set(values))),
  lifestyle: z.string().max(1000).nullish().transform((value) => (value ?? "").trim()),
  religiousPractices: z.string().max(1000).nullish().transform((value) => (value ?? "").trim()),
  gotra: optionalText(60),
  rashi: optionalText(60),
  nakshatra: optionalText(60),
  manglikStatus: optionalEnum(MANGLIK_STATUSES),
  birthTime: optionalText(40),
  birthPlace: optionalText(80),
  horoscopeVisible: z.boolean().default(false),
  preferences: preferencesSchema,
});

export type ProfilePayload = z.input<typeof profilePayloadSchema>;
export type ProfileData = z.output<typeof profilePayloadSchema>;

export function isValidDateOfBirth(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return false;
  if (date.toISOString().slice(0, 10) !== value) return false;
  return date.getTime() < Date.now();
}

export type ReviewValidation = {
  valid: boolean;
  fields: string[];
};

/**
 * Server-side gate for submitting a profile for moderation.
 *
 * Almost every profile field is mandatory. The only deliberately optional fields are
 * sensitive or low-signal extras: caste, income range, work location, horoscope/birth
 * details, and the free-text lifestyle / religious notes.
 */
export function validateProfileForReview(data: ProfileData): ReviewValidation {
  const fields: string[] = [];
  if (!isValidDateOfBirth(data.dateOfBirth)) {
    fields.push("dateOfBirth");
  } else {
    const age = calculateAge(data.dateOfBirth);
    if (age < minLegalAge(data.gender)) fields.push("dateOfBirth");
    if (age > 80) fields.push("dateOfBirth");
  }
  if (data.displayName.length < 2) fields.push("displayName");
  if (data.fullName.length < 2) fields.push("fullName");
  if (!data.heightCm) fields.push("heightCm");
  if (data.about.length < 40) fields.push("about");
  if (data.settlementIntention !== "yes_definitely") fields.push("settlementIntention");
  if (!data.currentCity && !data.currentLocalityId) fields.push("currentCity");
  if (!data.hometownCity) fields.push("hometownCity");
  if (data.settlementAreaIds.length === 0) fields.push("settlementAreaIds");
  if (!data.qualification) fields.push("qualification");
  if (!data.institution) fields.push("institution");
  if (!data.occupation) fields.push("occupation");
  if (!data.employer) fields.push("employer");
  if (!data.employmentType) fields.push("employmentType");
  if (!data.familyType) fields.push("familyType");
  if (data.familyIntro.length < 20) fields.push("familyIntro");
  if (!data.fatherOccupation) fields.push("fatherOccupation");
  if (!data.motherOccupation) fields.push("motherOccupation");
  if (!data.siblings) fields.push("siblings");
  if (!data.diet) fields.push("diet");
  if (!data.smoking) fields.push("smoking");
  if (data.interests.length === 0) fields.push("interests");
  if (data.preferences.minAge > data.preferences.maxAge) fields.push("preferences");
  if (!data.preferences.maritalStatuses.length) fields.push("preferences");
  if (!data.preferences.educationLevels.length) fields.push("preferences");
  if (!data.preferences.dietPreferences.length) fields.push("preferences");
  return { valid: fields.length === 0, fields };
}

export function parsePreferencesFromForm(formData: FormData): PreferencesData | null {
  const get = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  const getAll = (key: string) =>
    formData
      .getAll(key)
      .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
      .map((value) => value.trim());

  const minHeight = get("minHeightCm").trim();
  const maxHeight = get("maxHeightCm").trim();

  const raw = {
    minAge: Number(get("minAge") || 24),
    maxAge: Number(get("maxAge") || 34),
    minHeightCm: minHeight ? Number(minHeight) : null,
    maxHeightCm: maxHeight ? Number(maxHeight) : null,
    maritalStatuses: getAll("maritalStatuses"),
    educationLevels: getAll("educationLevels"),
    occupations: getAll("occupations").flatMap((value) =>
      value
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean),
    ),
    preferredAreaIds: getAll("preferredAreaIds"),
    settlementRequired: formData.get("settlementRequired") === "on",
    dietPreferences: getAll("dietPreferences"),
    communityPreferences: getAll("communityPreferences").flatMap((value) =>
      value
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean),
    ),
    castePreferences: getAll("castePreferences"),
    familyExpectations: get("familyExpectations").trim(),
    otherExpectations: get("otherExpectations").trim(),
  };
  const parsed = preferencesSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export const reportSchema = z.object({
  reportedProfileId: z.string().min(1),
  category: z.enum(REPORT_CATEGORIES),
  details: z.string().trim().max(1500).default(""),
  reportedMessageId: z.string().optional(),
});

export const messageSchema = z.object({
  body: z.string().trim().min(1).max(1000),
});

export const supportTicketSchema = z.object({
  category: z.enum(TICKET_CATEGORIES),
  subject: z.string().trim().min(2).max(140),
  message: z.string().trim().min(5).max(2500),
  contact: z.string().trim().max(40).default(""),
});

export const phoneSchema = z
  .string()
  .transform((value) => normalizedPhone(value))
  .refine((value) => isValidIndianMobile(value));

export function isVisibility(value: unknown): value is (typeof PROFILE_VISIBILITIES)[number] {
  return isOneOf(value, PROFILE_VISIBILITIES);
}

export function isPhotoVisibility(value: unknown): value is (typeof PHOTO_VISIBILITIES)[number] {
  return isOneOf(value, PHOTO_VISIBILITIES);
}
