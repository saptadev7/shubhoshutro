export const LOCALES = ["bn", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "bn";

export const GENDERS = ["female", "male"] as const;
export type Gender = (typeof GENDERS)[number];

export const MARITAL_STATUSES = [
  "never_married",
  "divorced",
  "widowed",
  "awaiting_divorce",
] as const;
export type MaritalStatus = (typeof MARITAL_STATUSES)[number];

export const SETTLEMENT_TIMELINES = [
  "already_in_kolkata",
  "within_6_months",
  "within_1_year",
  "after_marriage",
  "exploring",
] as const;
export type SettlementTimeline = (typeof SETTLEMENT_TIMELINES)[number];

export const SETTLEMENT_INTENTIONS = [
  "yes_definitely",
  "open_to_settling",
  "not_sure",
  "no_elsewhere",
] as const;
export type SettlementIntention = (typeof SETTLEMENT_INTENTIONS)[number];

export type GeoJsonPolygon =
  | { type: "Polygon"; coordinates: number[][][] }
  | { type: "MultiPolygon"; coordinates: number[][][][] };

export const KOLKATA_ZONES = [
  "south_kolkata",
  "central_kolkata",
  "north_kolkata",
  "howrah",
  "salt_lake",
  "new_town",
  "greater_kolkata",
] as const;
export type KolkataZone = (typeof KOLKATA_ZONES)[number];

export const PROFILE_VISIBILITIES = ["visible", "restricted", "hidden"] as const;
export type ProfileVisibility = (typeof PROFILE_VISIBILITIES)[number];

/** Optional identity (Aadhaar) verification lifecycle. Never inferred from discovery audience. */
export const IDENTITY_VERIFICATION_STATUSES = [
  "not_started",
  "pending",
  "verified",
  "failed",
] as const;
export type IdentityVerificationStatus = (typeof IDENTITY_VERIFICATION_STATUSES)[number];

/**
 * Explicit member choice about who can discover them.
 * - undecided: no choice yet (members remain discoverable normally; never auto-restricted)
 * - all_members: discoverable by everyone; can discover everyone
 * - non_verified_only: only non-verified members can discover them, and they only discover non-verified members
 */
export const DISCOVERY_AUDIENCES = ["undecided", "all_members", "non_verified_only"] as const;
export type DiscoveryAudience = (typeof DISCOVERY_AUDIENCES)[number];

export const AVAILABILITY_STATUSES = [
  "actively_looking",
  "in_serious_discussions",
  "temporarily_unavailable",
  "found_partner",
] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

export const PHOTO_VISIBILITIES = ["all", "connections", "hidden"] as const;
export type PhotoVisibility = (typeof PHOTO_VISIBILITIES)[number];

export const PROFILE_STATUSES = [
  "draft",
  "pending",
  "approved",
  "rejected",
  "suspended",
] as const;
export type ProfileStatus = (typeof PROFILE_STATUSES)[number];

export const USER_ROLES = ["member", "moderator", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ["active", "suspended", "banned", "deleted"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const PHOTO_STATUSES = ["pending", "approved", "rejected", "removed"] as const;
export type PhotoStatus = (typeof PHOTO_STATUSES)[number];

export const INTEREST_STATUSES = [
  "pending",
  "accepted",
  "declined",
  "withdrawn",
] as const;
export type InterestStatus = (typeof INTEREST_STATUSES)[number];

export const CONNECTION_STATUSES = ["active", "unmatched", "blocked", "ended"] as const;
export type ConnectionStatus = (typeof CONNECTION_STATUSES)[number];

export const MESSAGE_KINDS = ["text", "contact", "system"] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];

export const REPORT_CATEGORIES = [
  "fake_profile",
  "impersonation",
  "harassment",
  "inappropriate_photo",
  "financial_solicitation",
  "abusive_communication",
  "other",
] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export const REPORT_STATUSES = ["open", "reviewing", "resolved", "dismissed"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const TICKET_STATUSES = ["open", "in_progress", "resolved", "closed"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_CATEGORIES = [
  "account",
  "profile",
  "safety",
  "privacy",
  "technical",
  "other",
] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const VERIFICATION_TYPES = [
  "phone",
  "photo",
  "identity",
  "education",
  "profession",
] as const;
export type VerificationType = (typeof VERIFICATION_TYPES)[number];

export const VERIFICATION_STATUSES = ["pending", "approved", "rejected"] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const NOTIFICATION_TYPES = [
  "interest_received",
  "interest_accepted",
  "interest_declined",
  "new_message",
  "match",
  "system",
  "profile_approved",
  "profile_rejected",
  "report_update",
  "support_update",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const MANAGER_PERMISSIONS = ["edit_profile", "shortlist"] as const;
export type ManagerPermission = (typeof MANAGER_PERMISSIONS)[number];

export const DIETS = [
  "vegetarian",
  "non_vegetarian",
  "eggetarian",
  "vegan",
  "pescatarian",
  "jain",
] as const;
export type Diet = (typeof DIETS)[number];

export const HABITS = ["never", "occasionally", "regularly", "prefer_not_to_say"] as const;
export type Habit = (typeof HABITS)[number];

export const EDUCATION_LEVELS = [
  "higher_secondary",
  "diploma",
  "bachelor",
  "master",
  "professional",
  "doctorate",
] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];

export const EMPLOYMENT_TYPES = [
  "private_job",
  "government_job",
  "business",
  "self_employed",
  "professional_practice",
  "academic",
  "student",
  "not_working",
  "other",
] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const FAMILY_TYPES = ["nuclear", "joint", "other"] as const;
export type FamilyType = (typeof FAMILY_TYPES)[number];

export const INCOME_RANGES = [
  "below_5l",
  "5_10l",
  "10_20l",
  "20_35l",
  "35_50l",
  "above_50l",
  "prefer_not_to_say",
] as const;
export type IncomeRange = (typeof INCOME_RANGES)[number];

export const CASTES = [
  "brahmin",
  "brahmin_rarhi",
  "brahmin_barendra",
  "brahmin_baidik",
  "kayastha",
  "kayastha_dakshin_rarhi",
  "kayastha_uttar_rarhi",
  "kayastha_bangaja",
  "baidya",
  "mahishya",
  "sadgop",
  "subarnabanik",
  "gandhabanik",
  "tanti",
  "saha",
  "tili",
  "karmakar",
  "kumbhakar",
  "napit",
  "barujibi",
  "kaibarta",
  "namoshudra",
  "rajbanshi",
  "sc_bengali",
  "st_bengali",
  "other_hindu_bengali",
  "inter_caste",
  "prefer_not_to_say",
] as const;
export type Caste = (typeof CASTES)[number];

export const CASTE_PREFERENCES = ["any", ...CASTES] as const;
export type CastePreference = (typeof CASTE_PREFERENCES)[number];

export const GOTRAS = [
  "Sandilya",
  "Kashyap",
  "Bharadwaj",
  "Alambayan",
  "Maudgalya",
  "Gautam",
  "Sabarna",
  "Vatsya",
  "Kaushik",
  "Parashar",
  "Batsya",
  "Vyaghrapada",
  "Agastya",
  "Atreya",
  "Garga",
  "Jamadagni",
  "Katyayan",
  "Other",
  "Don't know",
] as const;
export type Gotra = (typeof GOTRAS)[number];

export const RASHIS = [
  "Mesha (Aries)",
  "Vrisha (Taurus)",
  "Mithuna (Gemini)",
  "Karkat (Cancer)",
  "Simha (Leo)",
  "Kanya (Virgo)",
  "Tula (Libra)",
  "Vrishchika (Scorpio)",
  "Dhanu (Sagittarius)",
  "Makara (Capricorn)",
  "Kumbha (Aquarius)",
  "Meena (Pisces)",
] as const;
export type Rashi = (typeof RASHIS)[number];

export const NAKSHATRAS = [
  "Ashwini",
  "Bharani",
  "Krittika",
  "Rohini",
  "Mrigashira",
  "Ardra",
  "Punarvasu",
  "Pushya",
  "Ashlesha",
  "Magha",
  "Purva Phalguni",
  "Uttara Phalguni",
  "Hasta",
  "Chitra",
  "Swati",
  "Vishakha",
  "Anuradha",
  "Jyeshtha",
  "Mula",
  "Purva Ashadha",
  "Uttara Ashadha",
  "Shravana",
  "Dhanishta",
  "Shatabhisha",
  "Purva Bhadrapada",
  "Uttara Bhadrapada",
  "Revati",
] as const;
export type Nakshatra = (typeof NAKSHATRAS)[number];

export const MANGLIK_STATUSES = [
  "non_manglik",
  "manglik",
  "partial",
  "dont_know",
  "prefer_not_to_say",
] as const;
export type ManglikStatus = (typeof MANGLIK_STATUSES)[number];

export type NotificationPrefs = {
  inApp: boolean;
  email: boolean;
  push: boolean;
  hideLockScreenDetails: boolean;
};

export const INTEREST_NOTE_MAX = 300;
export const MESSAGE_MAX = 1000;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const MAX_PHOTOS_PER_PROFILE = 6;

export function isOneOf<T extends string>(value: unknown, values: readonly T[]): value is T {
  return typeof value === "string" && (values as readonly string[]).includes(value);
}
