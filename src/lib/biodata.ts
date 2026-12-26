import type { profilePreferences, profiles } from "@/db/schema";
import { bn } from "@/lib/i18n/bn";
import { en } from "@/lib/i18n/en";
import { calculateAge, formatHeight } from "@/lib/format";

type ProfileRecord = typeof profiles.$inferSelect;
type PrefsRecord = typeof profilePreferences.$inferSelect;
type LocationRecord = { id: string; name: string; nameBn: string };

export type BiodataRow = { label: string; value: string; wide?: boolean };
export type BiodataSection = { id: string; title: string; rows: BiodataRow[] };

export type BiodataModel = {
  locale: "bn" | "en";
  documentTitle: string;
  brandName: string;
  heading: string;
  name: string;
  age: number;
  summary: string;
  photoSrc: string | null;
  sections: BiodataSection[];
  privacyNote: string;
  tagline: string;
};

const EMPTY = "—";
const SETTLEMENT_INTENTIONS: Record<string, { en: string; bn: string }> = {
  yes_definitely: { en: "Yes, definitely settling in Kolkata", bn: "হ্যাঁ, নিশ্চিতভাবে কলকাতায় থাকব" },
  open_to_settling: { en: "Open to settling in Kolkata", bn: "কলকাতায় থাকার ব্যাপারে ইতিবাচক" },
  not_sure: { en: "Not sure yet", bn: "এখনও নিশ্চিত নই" },
  no_elsewhere: { en: "Planning to settle elsewhere", bn: "অন্যত্র থাকার পরিকল্পনা" },
};

function value(input: string | null | undefined): string {
  const trimmed = (input ?? "").trim();
  return trimmed.length > 0 ? trimmed : EMPTY;
}

function list(values: string[]): string {
  const cleaned = values.map((item) => item.trim()).filter(Boolean);
  return cleaned.length > 0 ? cleaned.join(", ") : EMPTY;
}

export function buildBiodataModel(input: {
  profile: ProfileRecord;
  prefs: PrefsRecord;
  locations: LocationRecord[];
  locale: "bn" | "en";
  photoSrc?: string | null;
}): BiodataModel {
  const { profile: p, prefs, locations, locale } = input;
  const isBn = locale === "bn";
  const t = isBn ? bn : en;
  const locMap = new Map(locations.map((row) => [row.id, row]));
  const locLabel = (id: string) => {
    const row = locMap.get(id);
    if (!row) return "";
    return isBn ? row.nameBn : row.name;
  };
  const L = (english: string, bangla: string) => (isBn ? bangla : english);

  const age = calculateAge(p.dateOfBirth);
  const height = formatHeight(p.heightCm);
  const currentLocality = p.currentLocalityId ? locLabel(p.currentLocalityId) : "";
  const settlementAreas = p.settlementAreaIds.includes("__anywhere_greater_kolkata__")
    ? [locale === "bn" ? "বৃহত্তর কলকাতার যেকোনো এলাকা" : "Anywhere in Greater Kolkata"]
    : p.settlementAreaIds.map(locLabel).filter(Boolean);
  const preferredAreas = prefs.preferredAreaIds.map(locLabel).filter(Boolean);
  const settlementIntent = SETTLEMENT_INTENTIONS[p.settlementIntention] ?? SETTLEMENT_INTENTIONS.yes_definitely;

  const currentPlace = [currentLocality, p.currentCity, p.currentDistrict, p.currentState, p.currentCountry]
    .map((part) => (part ?? "").trim())
    .filter(Boolean)
    .filter((part, index, arr) => arr.indexOf(part) === index);

  const sections: BiodataSection[] = [
    {
      id: "personal",
      title: L("Personal Details", "ব্যক্তিগত তথ্য"),
      rows: [
        { label: t.fields.displayName, value: value(p.displayName) },
        { label: t.fields.fullName, value: value(p.fullName) },
        { label: t.fields.dateOfBirth, value: value(p.dateOfBirth) },
        { label: L("Age", "বয়স"), value: `${age}` },
        { label: t.fields.gender, value: t.enums.gender[p.gender] },
        {
          label: L("Height", "উচ্চতা"),
          value: height ? `${height.ft}′ ${height.inch}″ (${p.heightCm} cm)` : EMPTY,
        },
        { label: t.fields.maritalStatus, value: t.enums.marital[p.maritalStatus] },
        {
          label: t.fields.caste,
          value: p.caste ? t.enums.caste[p.caste as keyof typeof t.enums.caste] ?? value(p.caste) : EMPTY,
        },
      ],
    },
    {
      id: "residence",
      title: L("Residence & Hometown", "বাসস্থান ও আদি বাড়ি"),
      rows: [
        { label: L("Current city / area", "বর্তমান শহর / এলাকা"), value: currentPlace.length ? currentPlace.join(", ") : EMPTY },
        { label: L("Current locality", "বর্তমান এলাকা"), value: value(currentLocality) },
        { label: L("Current district", "বর্তমান জেলা"), value: value(p.currentDistrict) },
        { label: L("Current state", "বর্তমান রাজ্য"), value: value(p.currentState) },
        { label: L("Current country", "বর্তমান দেশ"), value: value(p.currentCountry) },
        { label: L("Neighbourhood", "পাড়া / মহল্লা"), value: value(p.currentNeighbourhood) },
        { label: L("Postal code", "পিন কোড"), value: value(p.currentPostalCode) },
        { label: L("Hometown city", "আদি বাড়ির শহর"), value: value(p.hometownCity) },
        { label: L("Hometown state", "আদি বাড়ির রাজ্য"), value: value(p.hometownState) },
        { label: L("Hometown country", "আদি বাড়ির দেশ"), value: value(p.hometownCountry) },
      ],
    },
    {
      id: "kolkata",
      title: t.profile.kolkataTitle,
      rows: [
        { label: L("Settlement plan", "বিয়ের পরের পরিকল্পনা"), value: isBn ? settlementIntent.bn : settlementIntent.en },
        { label: L("Settlement timeline", "কখন থেকে কলকাতায়"), value: t.enums.timeline[p.settlementTimeline] },
        { label: t.fields.settlementAreas, value: list(settlementAreas) },
        { label: L("Willing to settle in Kolkata", "কলকাতায় থাকতে রাজি"), value: p.willingToSettleInKolkata ? t.common.yes : t.common.no },
        { label: L("Open to relocate within Kolkata", "কলকাতার ভেতরে স্থানান্তরে রাজি"), value: p.openToRelocateWithinKolkata ? t.common.yes : t.common.no },
        { label: t.fields.workLocation, value: value(p.workLocation) },
      ],
    },
    {
      id: "career",
      title: L("Education & Career", "শিক্ষা ও কর্মজীবন"),
      rows: [
        { label: t.fields.qualification, value: p.qualification ? t.enums.education[p.qualification] : EMPTY },
        { label: t.fields.institution, value: value(p.institution) },
        { label: t.fields.occupation, value: value(p.occupation) },
        { label: t.fields.employer, value: value(p.employer) },
        { label: t.fields.employmentType, value: p.employmentType ? t.enums.employment[p.employmentType] : EMPTY },
        { label: t.fields.incomeRange, value: p.incomeRange ? t.enums.income[p.incomeRange] : EMPTY },
      ],
    },
    {
      id: "family",
      title: L("Family Background", "পারিবারিক তথ্য"),
      rows: [
        { label: t.fields.familyType, value: p.familyType ? t.enums.familyType[p.familyType] : EMPTY },
        { label: t.fields.familyIntro, value: value(p.familyIntro), wide: true },
        { label: t.fields.fatherOccupation, value: value(p.fatherOccupation) },
        { label: t.fields.motherOccupation, value: value(p.motherOccupation) },
        { label: t.fields.siblings, value: value(p.siblings) },
        { label: t.fields.familyLocation, value: value(p.familyLocation) },
      ],
    },
    {
      id: "lifestyle",
      title: L("Lifestyle & Interests", "জীবনযাত্রা ও আগ্রহ"),
      rows: [
        { label: t.fields.diet, value: p.diet ? t.enums.diet[p.diet] : EMPTY },
        { label: t.fields.smoking, value: p.smoking ? t.enums.habit[p.smoking] : EMPTY },
        { label: t.fields.drinking, value: p.drinking ? t.enums.habit[p.drinking] : EMPTY },
        { label: t.fields.interests, value: list(p.interests) },
        { label: L("Lifestyle notes", "জীবনযাত্রা সম্পর্কে"), value: value(p.lifestyle), wide: true },
        { label: L("Religious practices", "ধর্মীয় রীতি"), value: value(p.religiousPractices), wide: true },
      ],
    },
    {
      id: "horoscope",
      title: L("Horoscope & Birth Details", "জ্যোতিষ ও জন্ম তথ্য"),
      rows: [
        { label: L("Gotra", "গোত্র"), value: value(p.gotra) },
        { label: L("Rashi", "রাশি"), value: value(p.rashi) },
        { label: L("Nakshatra", "নক্ষত্র"), value: value(p.nakshatra) },
        { label: L("Manglik status", "মাঙ্গলিক অবস্থা"), value: p.manglikStatus ? p.manglikStatus.replace(/_/g, " ") : EMPTY },
        { label: L("Birth time", "জন্ম সময়"), value: value(p.birthTime) },
        { label: L("Birth place", "জন্মস্থান"), value: value(p.birthPlace) },
      ],
    },
    {
      id: "preferences",
      title: L("Partner Preferences", "পাত্র/পাত্রীর প্রত্যাশা"),
      rows: [
        { label: L("Preferred age range", "পছন্দের বয়স"), value: `${prefs.minAge} – ${prefs.maxAge} ${t.common.years}` },
        {
          label: L("Preferred height range", "পছন্দের উচ্চতা"),
          value:
            prefs.minHeightCm || prefs.maxHeightCm
              ? `${prefs.minHeightCm ?? "—"} – ${prefs.maxHeightCm ?? "—"} cm`
              : EMPTY,
        },
        {
          label: t.fields.maritalStatuses,
          value: list(prefs.maritalStatuses.map((status) => t.enums.marital[status])),
        },
        {
          label: t.fields.educationLevels,
          value: list(prefs.educationLevels.map((level) => t.enums.education[level])),
        },
        { label: L("Preferred occupations", "পছন্দের পেশা"), value: list(prefs.occupations) },
        { label: t.profile.preferredAreas, value: list(preferredAreas) },
        { label: L("Willing to settle in Kolkata", "কলকাতায় থাকতে হবে"), value: prefs.settlementRequired ? t.common.yes : t.common.no },
        { label: t.fields.dietPreferences, value: list(prefs.dietPreferences.map((diet) => t.enums.diet[diet])) },
        {
          label: t.fields.castePreferences,
          value: list(
            (prefs.castePreferences ?? []).map(
              (item) => t.enums.castePref[item as keyof typeof t.enums.castePref] ?? item,
            ),
          ),
        },
        { label: t.fields.familyExpectations, value: value(prefs.familyExpectations), wide: true },
        { label: L("Other expectations", "অন্যান্য প্রত্যাশা"), value: value(prefs.otherExpectations), wide: true },
      ],
    },
  ];

  const summaryParts = [
    currentPlace.length ? currentPlace.join(", ") : "",
    height ? `${height.ft}′ ${height.inch}″ (${p.heightCm} cm)` : "",
    t.enums.marital[p.maritalStatus],
  ].filter(Boolean);

  return {
    locale,
    documentTitle: L("Matrimonial Biodata", "বিবাহের জীবনবৃত্তান্ত"),
    brandName: "Shubhoshutro",
    heading: "শুভসূত্র",
    name: p.displayName,
    age,
    summary: summaryParts.join(" · "),
    photoSrc: input.photoSrc ?? null,
    sections,
    privacyNote: L(
      "For your privacy, phone numbers, email addresses, Aadhaar details and login information are never included in this biodata.",
      "গোপনীয়তার স্বার্থে এই জীবনবৃত্তান্তে মোবাইল নম্বর, ইমেল ঠিকানা, আধার তথ্য বা লগ-ইন তথ্য অন্তর্ভুক্ত করা হয় না।",
    ),
    tagline: L("Two lives. One city. A shared future.", "দুই জীবন। এক শহর। একই ভবিষ্যৎ।"),
  };
}

export function biodataHasAllCoreSections(model: BiodataModel): boolean {
  const requiredIds = ["personal", "residence", "kolkata", "career", "family", "lifestyle", "horoscope", "preferences"];
  return requiredIds.every((id) => model.sections.some((section) => section.id === id));
}
