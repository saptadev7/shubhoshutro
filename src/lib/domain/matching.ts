import type {
  AvailabilityStatus,
  Diet,
  EducationLevel,
  EmploymentType,
  FamilyType,
  Gender,
  Habit,
  KolkataZone,
  MaritalStatus,
  ProfileStatus,
  ProfileVisibility,
  SettlementIntention,
  SettlementTimeline,
} from "./constants";
import { calculateAge, minLegalAge } from "../format";

export type MatchPreferences = {
  minAge: number;
  maxAge: number;
  minHeightCm: number | null;
  maxHeightCm: number | null;
  maritalStatuses: MaritalStatus[];
  educationLevels: EducationLevel[];
  occupations: string[];
  preferredAreaIds: string[];
  /**
   * Opt-in: when true, selected education, occupation, diet, caste and
   * preferred-area preferences become hard eligibility gates. Defaults to false.
   */
  strictPreferences?: boolean;
  settlementRequired: boolean;
  dietPreferences: Diet[];
  castePreferences: string[];
};

export type MatchProfile = {
  profileId: string;
  gender: Gender;
  dateOfBirth: string;
  maritalStatus: MaritalStatus;
  status: ProfileStatus;
  availability?: AvailabilityStatus;
  visibility: ProfileVisibility;
  livesInKolkata: boolean;
  willingToSettleInKolkata: boolean;
  settlementIntention?: SettlementIntention;
  settlementTimeline: SettlementTimeline;
  zone: KolkataZone | null;
  currentLocalityId: string | null;
  settlementAreaIds: string[];
  qualification: EducationLevel | null;
  occupation: string | null;
  community: string | null;
  caste: string | null;
  diet: Diet | null;
  smoking: Habit | null;
  drinking: Habit | null;
  heightCm: number | null;
  preferences: MatchPreferences;

  // Optional discovery attributes. Eligibility/scoring works without them;
  // Discover filters and ranking use them when present.
  displayName?: string;
  about?: string;
  employer?: string | null;
  institution?: string | null;
  interests?: string[];
  currentCity?: string | null;
  locationName?: string | null;
  locationNameBn?: string | null;
  employmentType?: EmploymentType | null;
  familyType?: FamilyType | null;
  createdAt?: Date;
  lastActiveAt?: Date;
  completeness?: number;
  hasPhoto?: boolean;
  verified?: boolean;
};

export type MatchReason =
  | "settlement"
  | "settlementSame"
  | "age"
  | "education"
  | "profession"
  | "lifestyle"
  | "area";

export type Compatibility = {
  eligible: boolean;
  score: number;
  reasons: MatchReason[];
};

export const MATCH_WEIGHTS = {
  settlement: 30,
  age: 20,
  education: 15,
  profession: 15,
  lifestyle: 10,
  other: 10,
} as const;

export function hasKolkataPlan(profile: MatchProfile): boolean {
  if (profile.settlementIntention === "no_elsewhere") return false;
  if (profile.settlementIntention === "yes_definitely" || profile.settlementIntention === "open_to_settling") {
    return true;
  }
  return profile.livesInKolkata || profile.willingToSettleInKolkata;
}

function inAgeRange(
  age: number,
  prefs: Pick<MatchPreferences, "minAge" | "maxAge">,
): boolean {
  return age >= prefs.minAge && age <= prefs.maxAge;
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function occupationMatches(profile: MatchProfile, prefs: MatchPreferences): boolean {
  if (prefs.occupations.length === 0) return true;
  if (!profile.occupation) return false;
  const occupation = normalize(profile.occupation);
  return prefs.occupations.some((preferred) => {
    const wanted = normalize(preferred);
    return wanted.length > 0 && occupation.includes(wanted);
  });
}

function educationMatches(profile: MatchProfile, prefs: MatchPreferences): boolean {
  if (prefs.educationLevels.length === 0) return true;
  return profile.qualification !== null && prefs.educationLevels.includes(profile.qualification);
}

function casteMatches(candidate: MatchProfile, prefs: MatchPreferences): boolean {
  if (prefs.castePreferences.length === 0 || prefs.castePreferences.includes("any")) return true;
  if (!candidate.caste) return false;
  return prefs.castePreferences.includes(candidate.caste);
}

function lifestyleMatches(viewer: MatchProfile, candidate: MatchProfile): boolean {
  const dietMatch =
    viewer.preferences.dietPreferences.length === 0 ||
    (candidate.diet !== null && viewer.preferences.dietPreferences.includes(candidate.diet));
  const casteMatch = casteMatches(candidate, viewer.preferences);
  const smokeMatch =
    viewer.smoking === null || candidate.smoking === null || viewer.smoking === candidate.smoking;
  const drinkMatch =
    viewer.drinking === null || candidate.drinking === null || viewer.drinking === candidate.drinking;
  return dietMatch && casteMatch && smokeMatch && drinkMatch;
}

function areaOverlap(viewer: MatchProfile, candidate: MatchProfile): boolean {
  const viewerAreas = new Set([
    ...viewer.preferences.preferredAreaIds,
    ...viewer.settlementAreaIds,
  ]);
  const candidateAreas = new Set([
    ...candidate.preferences.preferredAreaIds,
    ...candidate.settlementAreaIds,
  ]);
  for (const areaId of viewerAreas) {
    if (areaId && candidateAreas.has(areaId)) return true;
  }
  return false;
}

function agePreferenceMatches(viewer: MatchProfile, candidate: MatchProfile, today: Date): boolean {
  const viewerAge = calculateAge(viewer.dateOfBirth, today);
  const candidateAge = calculateAge(candidate.dateOfBirth, today);
  const candidateOldEnough = candidateAge >= minLegalAge(candidate.gender);
  const viewerOldEnough = viewerAge >= minLegalAge(viewer.gender);
  return (
    candidateOldEnough &&
    viewerOldEnough &&
    inAgeRange(viewerAge, candidate.preferences) &&
    inAgeRange(candidateAge, viewer.preferences)
  );
}

/** Viewer's preferred height range applied to a candidate. Missing candidate height passes. */
function heightMatches(profile: MatchProfile, prefs: MatchPreferences): boolean {
  if (profile.heightCm === null) return true;
  if (prefs.minHeightCm !== null && profile.heightCm < prefs.minHeightCm) return false;
  if (prefs.maxHeightCm !== null && profile.heightCm > prefs.maxHeightCm) return false;
  return true;
}

function dietMatches(profile: MatchProfile, prefs: MatchPreferences): boolean {
  if (prefs.dietPreferences.length === 0) return true;
  return profile.diet !== null && prefs.dietPreferences.includes(profile.diet);
}

/** Preferred areas are hard only when non-empty and require a matching settlement area on the other side. */
function preferredAreasMatch(profile: MatchProfile, prefs: MatchPreferences): boolean {
  if (prefs.preferredAreaIds.length === 0) return true;
  return profile.settlementAreaIds.some((areaId) => prefs.preferredAreaIds.includes(areaId));
}

/**
 * Opt-in strict preference gates (viewer-side). Every empty preference passes;
 * only non-empty selected preferences restrict the pool.
 */
export function strictPreferencesMatch(
  viewer: MatchPreferences,
  candidate: MatchProfile,
): boolean {
  if (!viewer.strictPreferences) return true;
  if (!educationMatches(candidate, viewer)) return false;
  if (!occupationMatches(candidate, viewer)) return false;
  if (!dietMatches(candidate, viewer)) return false;
  if (!casteMatches(candidate, viewer)) return false;
  if (!preferredAreasMatch(candidate, viewer)) return false;
  return true;
}

/**
 * Hard eligibility for recommendation and search. Blocks, hides, suspended users,
 * and self-exclusion are applied by the data layer before this function is called.
 */
export function checkEligibility(
  viewer: MatchProfile,
  candidate: MatchProfile,
  today: Date = new Date(),
): boolean {
  if (viewer.profileId === candidate.profileId) return false;
  if (viewer.gender === candidate.gender) return false;
  if (candidate.status !== "approved") return false;
  if (candidate.visibility === "hidden") return false;
  if (candidate.availability && candidate.availability !== "actively_looking") return false;
  if (!agePreferenceMatches(viewer, candidate, today)) return false;
  if (!viewer.preferences.maritalStatuses.includes(candidate.maritalStatus)) return false;
  if (!candidate.preferences.maritalStatuses.includes(viewer.maritalStatus)) return false;
  if (viewer.preferences.settlementRequired && !hasKolkataPlan(candidate)) return false;
  if (candidate.preferences.settlementRequired && !hasKolkataPlan(viewer)) return false;
  if (!heightMatches(candidate, viewer.preferences)) return false;
  if (!strictPreferencesMatch(viewer.preferences, candidate)) return false;
  return true;
}

/**
 * Used when a profile has "restricted" visibility: only members who satisfy the
 * owner's own saved hard-preference rules may open the full profile.
 *
 * Always hard: age range, marital status, Kolkata settlement requirement and
 * viewer's preferred height range (missing viewer height passes).
 * Strict-only: education, occupation, diet, caste and preferred areas are applied
 * only when the owner enabled strict preferences on their own profile. The viewer's
 * own strict-preference toggle is irrelevant here.
 */
export function passesVisibilityFilters(owner: MatchProfile, viewer: MatchProfile): boolean {
  if (owner.visibility === "visible") return true;
  if (owner.visibility === "hidden") return false;
  const prefs = owner.preferences;
  if (!inAgeRange(calculateAge(viewer.dateOfBirth), prefs)) return false;
  if (!prefs.maritalStatuses.includes(viewer.maritalStatus)) return false;
  if (prefs.settlementRequired && !hasKolkataPlan(viewer)) return false;
  if (!heightMatches(viewer, prefs)) return false;
  if (prefs.strictPreferences) {
    if (!educationMatches(viewer, prefs)) return false;
    if (!occupationMatches(viewer, prefs)) return false;
    if (!dietMatches(viewer, prefs)) return false;
    if (!casteMatches(viewer, prefs)) return false;
    if (!preferredAreasMatch(viewer, prefs)) return false;
  }
  return true;
}

export function computeCompatibility(
  viewer: MatchProfile,
  candidate: MatchProfile,
  today: Date = new Date(),
): Compatibility {
  if (!checkEligibility(viewer, candidate, today)) {
    return { eligible: false, score: 0, reasons: [] };
  }

  const reasons: MatchReason[] = [];
  let score = 0;

  const bothPlan = hasKolkataPlan(viewer) && hasKolkataPlan(candidate);
  if (bothPlan) {
    score += MATCH_WEIGHTS.settlement;
    reasons.push(
      viewer.livesInKolkata && candidate.livesInKolkata ? "settlementSame" : "settlement",
    );
  }

  score += MATCH_WEIGHTS.age;
  reasons.push("age");

  const educationMatch = educationMatches(candidate, viewer.preferences);
  if (educationMatch) {
    score += MATCH_WEIGHTS.education;
    if (
      viewer.preferences.educationLevels.length > 0 ||
      candidate.preferences.educationLevels.length > 0
    ) {
      reasons.push("education");
    }
  }

  const professionMatch = occupationMatches(candidate, viewer.preferences);
  if (professionMatch) {
    score += MATCH_WEIGHTS.profession;
    if (viewer.preferences.occupations.length > 0 || candidate.preferences.occupations.length > 0) {
      reasons.push("profession");
    }
  }

  if (lifestyleMatches(viewer, candidate)) {
    score += MATCH_WEIGHTS.lifestyle;
    const hasStatedPreference =
      viewer.preferences.dietPreferences.length > 0 ||
      viewer.smoking !== null ||
      viewer.drinking !== null ||
      candidate.diet !== null;
    if (hasStatedPreference) reasons.push("lifestyle");
  }

  let other = 0;
  const areaMatch = areaOverlap(viewer, candidate);
  if (areaMatch) other += 5;
  if (viewer.zone && candidate.zone && viewer.zone === candidate.zone) other += 3;
  if (
    viewer.community &&
    candidate.community &&
    normalize(viewer.community) === normalize(candidate.community)
  ) {
    other += 2;
  }
  score += Math.min(MATCH_WEIGHTS.other, other);
  if (areaMatch) reasons.push("area");

  return { eligible: true, score, reasons };
}

type CompletenessInput = {
  displayName: string;
  dateOfBirth: string;
  gender: Gender;
  heightCm: number | null;
  maritalStatus: MaritalStatus;
  about: string;
  livesInKolkata: boolean;
  currentLocalityId: string | null;
  willingToSettleInKolkata: boolean;
  settlementAreaIds: string[];
  qualification: EducationLevel | null;
  institution: string | null;
  occupation: string | null;
  employer: string | null;
  familyType: string | null;
  familyIntro: string;
  diet: Diet | null;
  interests: string[];
  photoCount: number;
};

export function computeCompleteness(input: CompletenessInput): number {
  const checks: boolean[] = [
    Boolean(input.displayName.trim()),
    Boolean(input.dateOfBirth),
    Boolean(input.gender),
    input.heightCm !== null,
    Boolean(input.maritalStatus),
    input.about.trim().length >= 80,
    input.livesInKolkata || input.willingToSettleInKolkata,
    input.currentLocalityId !== null,
    input.settlementAreaIds.length > 0,
    Boolean(input.qualification),
    Boolean(input.institution?.trim()),
    Boolean(input.occupation?.trim()),
    Boolean(input.employer?.trim()),
    Boolean(input.familyType),
    input.familyIntro.trim().length >= 40,
    Boolean(input.diet),
    input.interests.length > 0,
    input.photoCount > 0,
  ];
  const completed = checks.filter(Boolean).length;
  return Math.round((completed / checks.length) * 100);
}
