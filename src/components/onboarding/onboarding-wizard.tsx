"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  Save,
  Search,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { Checkbox, Field, Input, RadioCard, Select, Textarea } from "@/components/ui/form";
import { useI18n } from "@/lib/i18n/client";
import { interpolate } from "@/lib/i18n/interpolate";
import { saveProfileAction } from "@/app/actions/profile";
import type { ProfilePayload } from "@/lib/validation";
import { calculateAge, feetInchesToCm, formatHeight, minLegalAge } from "@/lib/format";
import {
  CASTES,
  CASTE_PREFERENCES,
  DIETS,
  EDUCATION_LEVELS,
  EMPLOYMENT_TYPES,
  FAMILY_TYPES,
  GENDERS,
  GOTRAS,
  HABITS,
  INCOME_RANGES,
  KOLKATA_ZONES,
  MANGLIK_STATUSES,
  MARITAL_STATUSES,
  NAKSHATRAS,
  RASHIS,
  type KolkataZone,
} from "@/lib/domain/constants";
import { LocationDetector } from "@/components/app/location-detector";
import { WorldPlaceSelector } from "@/components/app/world-place-selector";
import { cn } from "@/lib/utils";

type LocationOption = { id: string; name: string; nameBn: string; zone: string };

type InitialPreferences = {
  minAge: number;
  maxAge: number;
  minHeightCm: number | null;
  maxHeightCm: number | null;
  maritalStatuses: import("@/lib/domain/constants").MaritalStatus[];
  educationLevels: import("@/lib/domain/constants").EducationLevel[];
  occupations: string[];
  preferredAreaIds: string[];
  strictPreferences: boolean;
  settlementRequired: boolean;
  dietPreferences: import("@/lib/domain/constants").Diet[];
  castePreferences: string[];
  familyExpectations: string;
  otherExpectations: string;
};

type InitialProfile = {
  displayName: string;
  fullName: string;
  dateOfBirth: string;
  gender: import("@/lib/domain/constants").Gender;
  heightCm: number | null;
  maritalStatus: import("@/lib/domain/constants").MaritalStatus;
  community: string;
  caste: string | null;
  about: string;
  livesInKolkata: boolean;
  currentLocalityId: string;
  currentCity: string;
  currentState: string | null;
  currentCountry: string;
  currentDistrict: string | null;
  currentNeighbourhood: string | null;
  currentPostalCode: string | null;
  locationConfirmed: boolean;
  hometownCity: string;
  hometownState: string;
  hometownCountry: string;
  willingToSettleInKolkata: boolean;
  settlementIntention: import("@/lib/domain/constants").SettlementIntention;
  settlementTimeline: import("@/lib/domain/constants").SettlementTimeline;
  settlementAreaIds: string[];
  workLocation: string;
  openToRelocateWithinKolkata: boolean;
  qualification: import("@/lib/domain/constants").EducationLevel | null;
  institution: string;
  occupation: string;
  employer: string;
  employmentType: import("@/lib/domain/constants").EmploymentType | null;
  incomeRange: import("@/lib/domain/constants").IncomeRange | null;
  familyType: import("@/lib/domain/constants").FamilyType | null;
  familyIntro: string;
  familyMembersCount: number | null;
  fatherOccupation: string;
  motherOccupation: string;
  siblings: string;
  familyLocation: string;
  diet: import("@/lib/domain/constants").Diet | null;
  smoking: import("@/lib/domain/constants").Habit | null;
  drinking: import("@/lib/domain/constants").Habit | null | undefined;
  interests: string[];
  lifestyle: string;
  religiousPractices: string;
  gotra: string;
  rashi: string;
  nakshatra: string;
  manglikStatus: import("@/lib/domain/constants").ManglikStatus | null;
  birthTime: string;
  birthPlace: string;
  horoscopeVisible: boolean;
  preferences: InitialPreferences;
};

const ONBOARDING_STEPS = [
  "gate_hindu",
  "gate_kolkata",
  "basic",
  "location",
  "career",
  "family",
  "photos",
  "preferences",
  "review",
] as const;

const EDIT_STEPS = [
  "basic",
  "location",
  "career",
  "family",
  "photos",
  "preferences",
  "review",
] as const;

type StepKey = (typeof ONBOARDING_STEPS)[number];

const MIN_HEIGHT_INCHES = 54; // 4'6"
const MAX_HEIGHT_INCHES = 84; // 7'0"

function cmToTotalInches(cm: number | null | undefined, fallback = 65): number {
  if (!cm || cm <= 0) return fallback;
  const inches = Math.round(cm / 2.54);
  return Math.max(MIN_HEIGHT_INCHES, Math.min(MAX_HEIGHT_INCHES, inches));
}

function formatInches(inches: number, isBn: boolean): string {
  const ft = Math.floor(inches / 12);
  const inc = inches % 12;
  const cm = feetInchesToCm(ft, inc);
  return isBn ? `${ft} ফুট ${inc} ইঞ্চি (${cm} সেমি)` : `${ft}'${inc}" (${cm} cm)`;
}

function emptyPayload(): InitialProfile {
  return {
    displayName: "",
    fullName: "",
    dateOfBirth: "",
    gender: "female",
    heightCm: 165,
    maritalStatus: "never_married",
    community: "Bengali Hindu",
    caste: null,
    about: "",
    livesInKolkata: false,
    currentLocalityId: "",
    currentCity: "",
    currentState: "West Bengal",
    currentCountry: "India",
    currentDistrict: null,
    currentNeighbourhood: null,
    currentPostalCode: null,
    locationConfirmed: false,
    hometownCity: "",
    hometownState: "",
    hometownCountry: "India",
    willingToSettleInKolkata: true,
    settlementIntention: "yes_definitely",
    settlementTimeline: "after_marriage",
    settlementAreaIds: [],
    workLocation: "",
    openToRelocateWithinKolkata: true,
    qualification: null,
    institution: "",
    occupation: "",
    employer: "",
    employmentType: null,
    incomeRange: null,
    familyType: null,
    familyIntro: "",
    familyMembersCount: null,
    fatherOccupation: "",
    motherOccupation: "",
    siblings: "",
    familyLocation: "",
    diet: null,
    smoking: null,
    drinking: undefined as InitialProfile["drinking"] ,
    interests: [],
    lifestyle: "",
    religiousPractices: "",
    gotra: "",
    rashi: "",
    nakshatra: "",
    manglikStatus: null,
    birthTime: "",
    birthPlace: "",
    horoscopeVisible: false,
    preferences: {
      minAge: 24,
      maxAge: 34,
      minHeightCm: 155,
      maxHeightCm: 185,
      maritalStatuses: ["never_married"],
      educationLevels: [],
      occupations: [],
      preferredAreaIds: [],
      strictPreferences: false,
      settlementRequired: true,
      dietPreferences: [],
      castePreferences: ["any"],
      familyExpectations: "",
      otherExpectations: "",
    },
  };
}

function sanitizeInitial(initial: InitialProfile | null): InitialProfile {
  if (!initial) return emptyPayload();
  return {
    ...initial,
    displayName: initial.displayName === "Member" ? "" : initial.displayName,
    fullName: initial.fullName === "Member" ? "" : initial.fullName,
    dateOfBirth: initial.dateOfBirth === "1900-01-01" ? "" : initial.dateOfBirth,
    heightCm: initial.heightCm ?? 165,
    preferences: {
      ...initial.preferences,
      minAge: Math.max(18, Math.min(70, initial.preferences.minAge || 24)),
      maxAge: Math.max(18, Math.min(70, initial.preferences.maxAge || 34)),
      minHeightCm: initial.preferences.minHeightCm ?? 152,
      maxHeightCm: initial.preferences.maxHeightCm ?? 188,
      strictPreferences: Boolean(initial.preferences.strictPreferences),
      castePreferences:
        initial.preferences.castePreferences?.length > 0
          ? initial.preferences.castePreferences
          : ["any"],
    },
  };
}

export function OnboardingWizard({
  locations,
  initial,
  profileId,
  isResume,
  rejectionReason,
  embedded = false,
  afterSaveHref = "/home",
}: {
  locations: LocationOption[];
  initial: InitialProfile | null;
  profileId: string | null;
  isResume: boolean;
  rejectionReason: string | null;
  embedded?: boolean;
  afterSaveHref?: string;
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const isBn = locale === "bn";
  const steps: readonly StepKey[] = embedded ? EDIT_STEPS : ONBOARDING_STEPS;
  const storageKey = `shubhoshutro:onboarding:${profileId ?? "new"}:${embedded ? "edit" : "onboard"}`;

  const [hydrated, setHydrated] = useState(false);
  const [payload, setPayload] = useState<InitialProfile>(() => sanitizeInitial(initial));
  const [stepIndex, setStepIndex] = useState(0);
  const [isHindu, setIsHindu] = useState<boolean | null>(embedded || isResume ? true : null);
  const [kolkataGateChoice, setKolkataGateChoice] = useState<"yes_definitely" | "not_sure" | null>(
    embedded || isResume ? "yes_definitely" : null,
  );
  const [adiBariSame, setAdiBariSame] = useState<boolean>(() => {
    if (!initial) return false;
    return Boolean(
      initial.currentCity &&
        initial.hometownCity &&
        initial.currentCity.toLowerCase() === initial.hometownCity.toLowerCase() &&
        initial.currentCountry.toLowerCase() === initial.hometownCountry.toLowerCase(),
    );
  });
  const [saving, setSaving] = useState<"draft" | "submit" | null>(null);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [interestDraft, setInterestDraft] = useState("");

  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const raw = window.sessionStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            stepIndex?: number;
            payload?: InitialProfile;
            isHindu?: boolean | null;
            kolkataGateChoice?: "yes_definitely" | "not_sure" | null;
            adiBariSame?: boolean;
          };
          if (parsed.payload) setPayload(parsed.payload);
          if (typeof parsed.stepIndex === "number" && parsed.stepIndex >= 0 && parsed.stepIndex < steps.length) {
            setStepIndex(parsed.stepIndex);
          }
          if (parsed.isHindu !== undefined) setIsHindu(parsed.isHindu);
          if (parsed.kolkataGateChoice !== undefined) setKolkataGateChoice(parsed.kolkataGateChoice);
          if (typeof parsed.adiBariSame === "boolean") setAdiBariSame(parsed.adiBariSame);
        }
      } catch {
        // ignore storage errors
      } finally {
        setHydrated(true);
      }
    });
  }, [storageKey, steps.length]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.sessionStorage.setItem(
        storageKey,
        JSON.stringify({ stepIndex, payload, isHindu, kolkataGateChoice, adiBariSame }),
      );
    } catch {
      // ignore quota errors
    }
  }, [hydrated, storageKey, stepIndex, payload, isHindu, kolkataGateChoice, adiBariSame]);

  const step = steps[stepIndex] ?? steps[0];

  const activeLocations = useMemo(
    () => locations.map((location) => ({ ...location, label: isBn ? location.nameBn : location.name })),
    [locations, isBn],
  );
  const locLabel = (id: string) => activeLocations.find((location) => location.id === id)?.label ?? "";

  const update = <K extends keyof InitialProfile>(key: K, value: InitialProfile[K]) => {
    setPayload((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key as string]) return prev;
      const next = { ...prev };
      delete next[key as string];
      return next;
    });
  };

  const updatePref = <K extends keyof InitialPreferences>(key: K, value: InitialPreferences[K]) => {
    setPayload((prev) => ({ ...prev, preferences: { ...prev.preferences, [key]: value } }));
  };

  const hasHoroscopeData = Boolean(
    payload.gotra ||
      payload.rashi ||
      payload.nakshatra ||
      payload.manglikStatus ||
      payload.birthTime.trim() ||
      payload.birthPlace.trim(),
  );

  const effectiveHoroscopeVisible = hasHoroscopeData && payload.horoscopeVisible;

  const dobAge = payload.dateOfBirth ? calculateAge(payload.dateOfBirth) : null;
  const requiredMinAge = minLegalAge(payload.gender);
  const ageTooYoung = dobAge !== null && dobAge < requiredMinAge;

  const validateStep = (key: StepKey): boolean => {
    // defaults for platform-fixed fields
    if (!(payload as any).religion?.trim()) (payload as any).religion = "Hindu";
    if (!(payload as any).motherTongue?.trim()) (payload as any).motherTongue = "Bengali";
    if (!payload.community?.trim()) (payload as any).community = "Bengali Hindu";
    const nextErrors: Record<string, string> = {};
    if (key === "gate_hindu") {
      if (isHindu !== true) {
        nextErrors.gate_hindu = isBn
          ? "এগিয়ে যেতে অনুগ্রহ করে 'হ্যাঁ' নির্বাচন করুন।"
          : "Please select Yes to continue.";
      }
    }
    if (key === "gate_kolkata") {
      if (kolkataGateChoice !== "yes_definitely") {
        nextErrors.gate_kolkata = isBn
          ? "এই প্ল্যাটফর্মটি কেবল বৃহত্তর কলকাতায় সংসার গড়তে ইচ্ছুক সদস্যদের জন্য।"
          : "This platform is only for members planning to settle in Greater Kolkata.";
      }
    }
    if (key === "basic") {
      if (payload.displayName.trim().length < 2) {
        nextErrors.displayName = t.onboarding.missingDisplayName;
      }
      if (payload.fullName.trim().length < 2) {
        nextErrors.fullName = isBn ? "সম্পূর্ণ নাম লিখুন।" : "Please enter your full name.";
      }
      if (!payload.dateOfBirth || ageTooYoung || (dobAge !== null && dobAge > 80)) {
        nextErrors.dateOfBirth =
          payload.gender === "male"
            ? isBn
              ? "পাত্রের বয়স অন্তত ২১ বছর হতে হবে।"
              : "Men must be at least 21 years old to join Shubhoshutro."
            : isBn
              ? "পাত্রীর বয়স অন্তত ১৮ বছর হতে হবে।"
              : "Women must be at least 18 years old to join Shubhoshutro.";
      }
      if (payload.about.trim().length < 40) {
        nextErrors.about = isBn
          ? "নিজের সম্পর্কে অন্তত ৪০ অক্ষর লিখুন।"
          : "Write at least 40 characters about yourself.";
      }
    }
    if (key === "location") {
      if (!payload.currentCountry || !payload.currentCity) {
        nextErrors.currentCity = isBn
          ? "অনুগ্রহ করে আপনার বর্তমান দেশ ও শহর বেছে নিন।"
          : "Please select your current country and city.";
      }
      const hometownCity = adiBariSame ? payload.currentCity : payload.hometownCity;
      if (!hometownCity) {
        nextErrors.hometownCity = isBn
          ? "আপনার আদি বাড়ির শহর বেছে নিন।"
          : "Please select your hometown city.";
      }
      if (payload.settlementAreaIds.length === 0) {
        nextErrors.settlementAreaIds = isBn
          ? "অন্তত একটি পছন্দের এলাকা বেছে নিন।"
          : "Select at least one preferred area in Greater Kolkata.";
      }
    }
        if (key === "career") {
      if (!payload.qualification || !payload.occupation.trim()) {
        nextErrors.career = t.onboarding.missingBasics;
      }
      if (!payload.institution.trim()) {
        nextErrors.institution = isBn ? "প্রতিষ্ঠানের নাম লিখুন।" : "Enter your institution name.";
      }
      if (!payload.employmentType) {
        nextErrors.employmentType = isBn ? "কাজের ধরন বেছে নিন।" : "Select your employment type.";
      }
      if (!payload.incomeRange) {
        nextErrors.incomeRange = isBn ? "বার্ষিক আয় বেছে নিন।" : "Select your annual income range.";
      }
    }
if (key === "family") {
      if (!payload.familyMembersCount || payload.familyMembersCount < 1 || payload.familyMembersCount > 20) {
        nextErrors.familyMembersCount = isBn ? "পরিবারের মোট সদস্য সংখ্যা দিন (১–২০)।" : "Enter total family members (1–20).";
      }
      if (!payload.familyType || payload.familyIntro.trim().length < 20 || !payload.diet) {
        nextErrors.family = isBn
          ? "পরিবারের ধরন, সংক্ষিপ্ত পরিচয় (অন্তত ২০ অক্ষর) ও খাদ্যাভ্যাস বেছে নিন।"
          : "Select family type, family introduction (20+ chars), and diet.";
      }
      if (!payload.fatherOccupation.trim() || !payload.motherOccupation.trim() || !payload.siblings.trim()) {
        nextErrors.familyDetails = isBn
          ? "বাবা-মায়ের পেশা ও ভাইবোনের তথ্য লিখুন।"
          : "Fill in your parents' occupations and siblings details.";
      }
      if (!payload.smoking) {
        nextErrors.smoking = isBn ? "ধূমপানের অভ্যাস বেছে নিন।" : "Select your smoking habit.";
      }
      if (payload.interests.length === 0) {
        nextErrors.interests = t.onboarding.chooseAtLeastOne;
      }
    }
    if (key === "preferences") {
      if (payload.preferences.minAge > payload.preferences.maxAge) {
        nextErrors.preferences = isBn ? "সর্বনিম্ন বয়স সর্বোচ্চ বয়সের চেয়ে বেশি হতে পারে না।" : "Minimum age cannot exceed maximum age.";
      }
      if (payload.preferences.maritalStatuses.length === 0) {
        nextErrors.preferences = t.onboarding.chooseAtLeastOne;
      }
      if (payload.preferences.educationLevels.length === 0) {
        nextErrors.preferences = isBn ? "অন্তত একটি শিক্ষাগত যোগ্যতা বেছে নিন।" : "Select at least one education level.";
      }
      if (payload.preferences.dietPreferences.length === 0) {
        nextErrors.preferences = isBn ? "অন্তত একটি খাদ্যাভ্যাস বেছে নিন।" : "Select at least one diet preference.";
      }
    }
    setErrors(nextErrors);
    const ok = Object.keys(nextErrors).length === 0;
    if (!ok) {
      const firstKey = Object.keys(nextErrors)[0];
      const idMap: Record<string, string> = { displayName:"displayName", dateOfBirth:"dob-day", heightCm:"heightCm", religion:"religion", motherTongue:"motherTongue", community:"community", about:"about", currentCity:"current-country", hometownCity:"hometown-country", settlementAreaIds:"settlementAreaIds", institution:"institution", occupation:"occupation", employmentType:"employmentType", incomeRange:"incomeRange", familyMembersCount:"familyMembersCount", familyIntro:"familyIntro", siblings:"siblings", familyDetails:"siblings", smoking:"smoking", drinking:"drinking", interests:"interestInput", intent:"intent-yes", consent:"consent" };
      const id = idMap[firstKey] || firstKey;
      requestAnimationFrame(() => {
        const el = document.getElementById(id) || document.querySelector('[name="'+id+'"]');
        if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); (el as HTMLElement).focus?.(); }
        else { window.scrollTo({ top: 0, behavior: "smooth" }); }
      });
    }
    return ok;
  };

  const toActionPayload = (): ProfilePayload => ({
    ...payload,
    drinking: (payload.drinking ?? undefined) as ProfilePayload["drinking"],
    caste: (payload.caste || null) as ProfilePayload["caste"],
    community: payload.community || null,
    familyLocation: payload.familyLocation || null,
    settlementIntention: kolkataGateChoice === "not_sure" ? "not_sure" : "yes_definitely",
    willingToSettleInKolkata: kolkataGateChoice !== "not_sure",
    settlementTimeline: "after_marriage",
    currentLocalityId: payload.currentLocalityId || null,
    currentCity: payload.currentCity || null,
    currentState: payload.currentState || null,
    currentDistrict: payload.currentDistrict || null,
    currentNeighbourhood: payload.currentNeighbourhood || null,
    currentPostalCode: null,
    hometownCity: (adiBariSame ? payload.currentCity : payload.hometownCity) || null,
    hometownState: (adiBariSame ? payload.currentState : payload.hometownState) || null,
    hometownCountry: (adiBariSame ? payload.currentCountry : payload.hometownCountry) || "India",
    workLocation: payload.workLocation || null,
    institution: payload.institution || null,
    occupation: payload.occupation || null,
    employer: payload.employer || null,
    fatherOccupation: payload.fatherOccupation || null,
    motherOccupation: payload.motherOccupation || null,
    siblings: payload.siblings || null,
    familyMembersCount: payload.familyMembersCount ?? null,
    gotra: payload.gotra || null,
    rashi: payload.rashi || null,
    nakshatra: payload.nakshatra || null,
    manglikStatus: payload.manglikStatus || null,
    birthTime: payload.birthTime || null,
    birthPlace: payload.birthPlace || null,
    horoscopeVisible: effectiveHoroscopeVisible,
    preferences: {
      ...payload.preferences,
      castePreferences: payload.preferences.castePreferences ?? ["any"],
    },
  });

  const stepForField = (field: string): StepKey | null => {
    if (field === "settlementIntention") return "gate_kolkata";
    if (
      ["displayName", "fullName", "dateOfBirth", "heightCm", "about"].includes(field)
    ) {
      return "basic";
    }
    if (["currentCity", "hometownCity", "settlementAreaIds"].includes(field)) return "location";
    if (["qualification", "institution", "occupation", "employer", "employmentType"].includes(field)) {
      return "career";
    }
    if (
      [
        "familyType",
        "familyIntro",
        "fatherOccupation",
        "motherOccupation",
        "siblings",
        "diet",
        "smoking",
        "interests",
      ].includes(field)
    ) {
      return "family";
    }
    if (field === "preferences") return "preferences";
    return null;
  };

  const handleSave = async (mode: "draft" | "submit") => {
    if (mode === "submit") {
      if (!consent && !embedded) {
        setErrors({ consent: t.onboarding.consentRequired });
        return;
      }
      for (let i = 0; i < steps.length - 1; i += 1) {
        if (!validateStep(steps[i])) {
          setStepIndex(i);
          toast.error(t.onboarding.missingBasics);
          return;
        }
      }
    }
    setSaving(mode);
    const result = await saveProfileAction(toActionPayload(), {
      submit: mode === "submit",
      profileId: profileId ?? undefined,
    });
    setSaving(null);
    if (!result || !result.ok) {
      if (result?.code === "incomplete") {
        const fields = (result.message ?? "").split(",").filter(Boolean);
        const target = fields.map(stepForField).find((s): s is StepKey => Boolean(s && steps.includes(s)));
        if (target) {
          setStepIndex(steps.indexOf(target));
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        toast.error(
          isBn
            ? "কিছু বাধ্যতামূলক তথ্য বাকি আছে। চিহ্নিত ঘরগুলো পূরণ করুন।"
            : "Some required details are missing. Please complete the highlighted fields.",
        );
      } else {
        toast.error(t.onboarding.saveFailed);
      }
      return;
    }

    // Save draft: keep the member on the current step. Nothing is completed or redirected.
    if (mode === "draft") {
      toast.success(t.onboarding.draftSaved);
      if (embedded && stepIndex === steps.length - 1) {
        router.push(afterSaveHref);
        router.refresh();
      } else if (embedded) {
        router.refresh();
      }
      return;
    }

    // Final submission finished onboarding; the caller now routes to mobile verification (or /home).
    try {
      window.sessionStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
    toast.success(t.common.saved);
    router.push(afterSaveHref);
    router.refresh();
  };

  const handleBack = () => {
    if (stepIndex > 0) {
      setStepIndex((i) => i - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (embedded) {
      router.push(afterSaveHref);
    }
    // On the first onboarding step there is nowhere safe to go back to.
  };

  const nextDisabled =
    (step === "gate_hindu" && isHindu !== true) ||
    (step === "gate_kolkata" && kolkataGateChoice !== "yes_definitely") ||
    (step === "basic" && ageTooYoung);

  const heightInches = cmToTotalInches(payload.heightCm, 65);
  const prefMinHeightIn = cmToTotalInches(payload.preferences.minHeightCm, 60);
  const prefMaxHeightIn = cmToTotalInches(payload.preferences.maxHeightCm, 73);

  return (
    <div className={cn("min-h-dvh bg-shankha sm:bg-paper/60", embedded && "min-h-0 bg-transparent")}>
      {/* App-style minimal top bar + segmented progress */}
      <header
        className={cn(
          "sticky top-0 z-30 bg-shankha/95 pt-[env(safe-area-inset-top)] backdrop-blur-md sm:border-b sm:border-line",
          embedded && "rounded-t-2xl",
        )}
      >
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={handleBack}
            className="-ml-2 inline-flex size-11 items-center justify-center rounded-full text-ink transition active:scale-95 hover:bg-paper"
            aria-label={t.common.back}
          >
            <ArrowLeft className="size-5" aria-hidden />
          </button>

          <span className="text-sm font-semibold text-muted">
            {isBn ? `ধাপ ${stepIndex + 1} / ${steps.length}` : `Step ${stepIndex + 1} / ${steps.length}`}
          </span>

          <LanguageSwitcher />
        </div>
        <div className="mx-auto flex max-w-2xl gap-1 px-4 pb-3 sm:px-6" role="progressbar" aria-valuenow={stepIndex + 1} aria-valuemin={1} aria-valuemax={steps.length}>
          {steps.map((s, idx) => (
            <span
              key={s}
              className={cn(
                "h-1 flex-1 rounded-full transition-colors duration-200",
                idx <= stepIndex ? "bg-mustard" : "bg-line",
              )}
            />
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 pb-32 pt-5 sm:px-6 sm:py-8 sm:pb-32">
        {rejectionReason ? (
          <div className="mb-5 rounded-2xl border border-sindoor/30 bg-sindoor-soft p-4 text-sm text-sindoor">
            <p className="font-semibold">{t.home.rejectedTitle}</p>
            <p className="mt-1">{rejectionReason}</p>
          </div>
        ) : null}

        {step === "gate_hindu" ? (
          <GateHinduStep
            isBn={isBn}
            value={isHindu}
            onChange={(val) => {
              setIsHindu(val);
              setErrors({});
            }}
          />
        ) : null}

        {step === "gate_kolkata" ? (
          <GateKolkataStep
            isBn={isBn}
            value={kolkataGateChoice}
            onChange={(val) => {
              setKolkataGateChoice(val);
              setErrors({});
            }}
          />
        ) : null}

        {step === "basic" ? (
          <Card className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-ink">{t.onboarding.stepBasic}</h1>
              <p className="mt-1 text-sm text-muted">{t.onboarding.step2Lead}</p>
            </div>

            <Field label={t.fields.gender} required>
              <div className="grid grid-cols-2 gap-3">
                {GENDERS.map((gender) => (
                  <RadioCard
                    key={gender}
                    name="gender"
                    value={gender}
                    checked={payload.gender === gender}
                    onChange={() => update("gender", gender)}
                    label={t.enums.gender[gender]}
                  />
                ))}
              </div>
            </Field>

            <Field
              label={t.fields.dateOfBirth}
              htmlFor="dob"
              required
              hint={
                payload.gender === "male"
                  ? isBn
                    ? "পাত্রের বয়স অন্তত ২১ বছর হতে হবে।"
                    : "Minimum age for men is 21 years."
                  : isBn
                    ? "পাত্রীর বয়স অন্তত ১৮ বছর হতে হবে।"
                    : "Minimum age for women is 18 years."
              }
              error={errors.dateOfBirth}
            >
              <Input
                id="dob"
                type="date"
                max={new Date().toISOString().slice(0, 10)}
                value={payload.dateOfBirth}
                onChange={(e) => update("dateOfBirth", e.target.value)}
              />
            </Field>

            {ageTooYoung ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-sindoor/40 bg-sindoor-soft p-3.5 text-sm text-sindoor"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                <div>
                  <p className="font-semibold">
                    {isBn ? "বয়সের শর্ত পূরণ হয়নি" : "Minimum marriage age requirement"}
                  </p>
                  <p className="mt-0.5 text-xs">
                    {payload.gender === "male"
                      ? isBn
                        ? "শুভসূত্র ব্যবহার করতে পাত্রের বয়স অন্তত ২১ বছর হতে হবে। আপনার বয়স এখনও ২১ পূর্ণ হয়নি।"
                        : "To register as a groom on Shubhoshutro, you must be at least 21 years old."
                      : isBn
                        ? "শুভসূত্র ব্যবহার করতে পাত্রীর বয়স অন্তত ১৮ বছর হতে হবে। আপনার বয়স এখনও ১৮ পূর্ণ হয়নি।"
                        : "To register as a bride on Shubhoshutro, you must be at least 18 years old."}
                  </p>
                </div>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t.fields.displayName} htmlFor="displayName" required error={errors.displayName}>
                <Input
                  id="displayName"
                  value={payload.displayName}
                  onChange={(e) => update("displayName", e.target.value)}
                  maxLength={50}
                  placeholder={isBn ? "যেমন: অনন্যা" : "e.g. Ananya"}
                />
              </Field>
              <Field label={t.fields.fullName} htmlFor="fullName" required error={errors.fullName}>
                <Input
                  id="fullName"
                  value={payload.fullName}
                  onChange={(e) => update("fullName", e.target.value)}
                  maxLength={100}
                />
              </Field>
            </div>

            <Field
              label={isBn ? "উচ্চতা (ফুট ও ইঞ্চি)" : "Height (feet & inches)"}
              htmlFor="heightSlider"
              required
            >
              <div className="rounded-2xl border border-line bg-paper/60 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-ink">
                    {formatInches(heightInches, isBn)}
                  </span>
                  <span className="text-xs text-muted">4&apos;6&quot; – 7&apos;0&quot;</span>
                </div>
                <input
                  id="heightSlider"
                  type="range"
                  min={MIN_HEIGHT_INCHES}
                  max={MAX_HEIGHT_INCHES}
                  value={heightInches}
                  onChange={(e) => {
                    const inc = Number(e.target.value);
                    update("heightCm", feetInchesToCm(Math.floor(inc / 12), inc % 12));
                  }}
                  className="mt-3 w-full accent-sindoor"
                />
              </div>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t.fields.maritalStatus} htmlFor="maritalStatus" required>
                <Select
                  id="maritalStatus"
                  value={payload.maritalStatus}
                  onChange={(e) =>
                    update("maritalStatus", e.target.value as InitialProfile["maritalStatus"])
                  }
                >
                  {MARITAL_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {t.enums.marital[status]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t.fields.caste} htmlFor="caste" hint={t.fields.casteHint} optionalLabel={t.common.optional}>
                <Select
                  id="caste"
                  value={payload.caste ?? ""}
                  onChange={(e) => update("caste", e.target.value || null)}
                >
                  <option value="">{isBn ? "বেছে নিন" : "Select caste"}</option>
                  {CASTES.map((caste) => (
                    <option key={caste} value={caste}>
                      {t.enums.caste[caste]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field
              label={t.fields.about}
              htmlFor="about"
              required
              error={errors.about}
              hint={interpolate(t.onboarding.charCount, { count: payload.about.length, max: 2000 })}
            >
              <Textarea
                id="about"
                rows={4}
                value={payload.about}
                onChange={(e) => update("about", e.target.value)}
                maxLength={2000}
                placeholder={
                  isBn
                    ? "আপনার স্বভাব, মূল্যবোধ ও জীবনে কী খুঁজছেন সে সম্পর্কে লিখুন…"
                    : "Share your personality, values, and what matters to you in life…"
                }
              />
            </Field>
          </Card>
        ) : null}

        {step === "location" ? (
          <div className="space-y-5">
            <Card className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-ink">
                  {isBn ? "বর্তমান ঠিকানা ও আদি বাড়ি" : "Where you live & Adi Bari"}
                </h1>
                <p className="mt-1 text-sm text-muted">
                  {isBn
                    ? "আমরা কেবল আপনার দেশ, রাজ্য, শহর এবং কলকাতার ক্ষেত্রে বৃহত্তর এলাকা সংরক্ষণ করি।"
                    : "We only store your country, state, city, and broad area — never your exact address."}
                </p>
              </div>

              <LocationDetector
                locale={locale}
                locations={activeLocations}
                currentLocalityId={payload.currentLocalityId}
                value={{
                  currentCountry: payload.currentCountry,
                  currentState: payload.currentState,
                  currentCity: payload.currentCity || null,
                  currentDistrict: payload.currentDistrict,
                  currentNeighbourhood: payload.currentNeighbourhood,
                  currentPostalCode: null,
                  locationConfirmed: payload.locationConfirmed,
                }}
                onChange={(next) => {
                  setPayload((prev) => ({
                    ...prev,
                    currentCountry: next.currentCountry,
                    currentState: next.currentState,
                    currentCity: next.currentCity ?? "",
                    currentDistrict: next.currentDistrict,
                    currentNeighbourhood: next.currentNeighbourhood,
                    currentPostalCode: null,
                    locationConfirmed: next.locationConfirmed,
                  }));
                  setErrors((prev) => {
                    if (!prev.currentCity) return prev;
                    const copy = { ...prev };
                    delete copy.currentCity;
                    return copy;
                  });
                }}
                onKolkataLocalityDetected={(localityId) => {
                  update("currentLocalityId", localityId ?? "");
                }}
              />
              {errors.currentCity ? (
                <p className="text-xs font-medium text-sindoor">{errors.currentCity}</p>
              ) : null}

              <div className="space-y-4 rounded-2xl border border-line bg-paper/60 p-4">
                <Field
                  label={
                    isBn
                      ? "আপনার আদি বাড়ি (Hometown) কি বর্তমান ঠিকানার সাথে একই?"
                      : "Is your Adi Bari (hometown) the same as your current location?"
                  }
                >
                  <div className="grid grid-cols-2 gap-3">
                    <RadioCard
                      name="adiBariSame"
                      value="yes"
                      checked={adiBariSame}
                      onChange={() => setAdiBariSame(true)}
                      label={t.common.yes}
                    />
                    <RadioCard
                      name="adiBariSame"
                      value="no"
                      checked={!adiBariSame}
                      onChange={() => setAdiBariSame(false)}
                      label={t.common.no}
                    />
                  </div>
                </Field>

                <WorldPlaceSelector
                  country={(adiBariSame ? payload.currentCountry : payload.hometownCountry) || "India"}
                  state={(adiBariSame ? payload.currentState : payload.hometownState) || null}
                  city={(adiBariSame ? payload.currentCity : payload.hometownCity) || null}
                  locale={locale}
                  disabled={adiBariSame}
                  idPrefix="hometown"
                  onChange={(next) => {
                    setPayload((prev) => ({
                      ...prev,
                      hometownCountry: next.country,
                      hometownState: next.state ?? "",
                      hometownCity: next.city ?? "",
                    }));
                  }}
                />
                {errors.hometownCity ? (
                  <p className="mt-2 text-xs font-medium text-sindoor">{errors.hometownCity}</p>
                ) : null}
              </div>
            </Card>

            <Card className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-ink">
                  {t.fields.settlementAreas} <span className="text-sindoor">*</span>
                </h2>
                <p className="mt-1 text-sm text-muted">{t.onboarding.helpSettlementAreas}</p>
                {errors.settlementAreaIds ? (
                  <p className="mt-2 text-xs font-medium text-sindoor">{errors.settlementAreaIds}</p>
                ) : null}
              </div>
              <LocalityMultiPicker
                locations={activeLocations}
                selected={payload.settlementAreaIds}
                onChange={(ids) => update("settlementAreaIds", ids)}
                locale={locale}
              />
            </Card>
          </div>
        ) : null}

        {step === "career" ? (
          <Card className="space-y-5">
            <div>
              <h1 className="font-display text-2xl font-bold text-ink">{t.onboarding.stepCareer}</h1>
              <p className="mt-1 text-sm text-muted">{t.onboarding.step3Lead}</p>
            </div>

            {errors.career ? (
              <p className="rounded-xl border border-sindoor/30 bg-sindoor-soft px-3 py-2 text-xs text-sindoor">
                {errors.career}
              </p>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t.fields.qualification} htmlFor="qualification" required>
                <Select
                  id="qualification"
                  value={payload.qualification ?? ""}
                  onChange={(e) =>
                    update(
                      "qualification",
                      (e.target.value || null) as InitialProfile["qualification"],
                    )
                  }
                >
                  <option value="">{isBn ? "বেছে নিন" : "Select"}</option>
                  {EDUCATION_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {t.enums.education[level]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t.fields.institution} htmlFor="institution" required error={errors.institution}>
                <Input
                  id="institution"
                  value={payload.institution}
                  onChange={(e) => update("institution", e.target.value)}
                  maxLength={120}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t.fields.occupation} htmlFor="occupation" required>
                <Input
                  id="occupation"
                  value={payload.occupation}
                  onChange={(e) => update("occupation", e.target.value)}
                  maxLength={120}
                />
              </Field>
              <Field label={t.fields.workLocation} htmlFor="workLocation">
                <Input
                  id="workLocation"
                  value={payload.workLocation}
                  onChange={(e) => update("workLocation", e.target.value)}
                  placeholder={isBn ? "যেমন: সল্টলেক সেক্টর ৫" : "e.g. Salt Lake Sector V"}
                  maxLength={120}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t.fields.employer} htmlFor="employer" optionalLabel={t.common.optional}>
                <Input
                  id="employer"
                  value={payload.employer}
                  onChange={(e) => update("employer", e.target.value)}
                  maxLength={120}
                />
              </Field>
              <Field
                label={t.fields.employmentType}
                htmlFor="employmentType"
                required
                error={errors.employmentType}
              >
                <Select
                  id="employmentType"
                  value={payload.employmentType ?? ""}
                  onChange={(e) =>
                    update(
                      "employmentType",
                      (e.target.value || null) as InitialProfile["employmentType"],
                    )
                  }
                >
                  <option value="">{isBn ? "বেছে নিন" : "Select"}</option>
                  {EMPLOYMENT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {t.enums.employment[type]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field label={t.fields.incomeRange} htmlFor="incomeRange" required error={errors.incomeRange}>
              <Select
                id="incomeRange"
                value={payload.incomeRange ?? ""}
                onChange={(e) =>
                  update("incomeRange", (e.target.value || null) as InitialProfile["incomeRange"])
                }
              >
                <option value="">{isBn ? "বেছে নিন" : "Select"}</option>
                {INCOME_RANGES.map((range) => (
                  <option key={range} value={range}>
                    {t.enums.income[range]}
                  </option>
                ))}
              </Select>
            </Field>
          </Card>
        ) : null}

        {step === "family" ? (
          <div className="space-y-5">
            <Card className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-ink">{t.onboarding.stepFamily}</h1>
                <p className="mt-1 text-sm text-muted">{t.onboarding.step4Lead}</p>
              </div>

              {errors.family ? (
                <p className="rounded-xl border border-sindoor/30 bg-sindoor-soft px-3 py-2 text-xs text-sindoor">
                  {errors.family}
                </p>
              ) : null}

              <Field label={t.fields.familyType} required>
                <div className="grid gap-3 sm:grid-cols-3">
                  {FAMILY_TYPES.map((ft) => (
                    <RadioCard
                      key={ft}
                      name="familyType"
                      value={ft}
                      checked={payload.familyType === ft}
                      onChange={() => update("familyType", ft)}
                      label={t.enums.familyType[ft]}
                    />
                  ))}
                </div>
              </Field>

                            <Field label={isBn ? "পরিবারে মোট কতজন সদস্য?" : "How many family members in total?"} htmlFor="familyMembersCount" required error={errors.familyMembersCount} hint={isBn ? "১–২০" : "1–20"}>
                <Input
                  id="familyMembersCount"
                  type="number"
                  min={1}
                  max={20}
                  value={payload.familyMembersCount ?? ""}
                  onChange={(e) => update("familyMembersCount", e.target.value ? Math.min(20, Math.max(1, Math.round(Number(e.target.value)))) : null)}
                  placeholder={isBn ? "যেমন: ৪" : "e.g. 4"}
                />
              </Field>

<Field
                label={t.fields.familyIntro}
                htmlFor="familyIntro"
                required
                hint={interpolate(t.onboarding.charCount, { count: payload.familyIntro.length, max: 2000 })}
              >
                <Textarea
                  id="familyIntro"
                  rows={3}
                  value={payload.familyIntro}
                  onChange={(e) => update("familyIntro", e.target.value)}
                  maxLength={2000}
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-3">
                                            <Field label={t.fields.fatherOccupation} htmlFor="fatherOccupation" optionalLabel={t.common.optional}>
                <Select id="fatherOccupation" value={["Service (Private)","Government Service","Business","Self-employed","Homemaker","Retired","Not applicable / Deceased","Other"].includes(payload.fatherOccupation ?? "") ? (payload.fatherOccupation as string) : (payload.fatherOccupation ? "Other" : "")} onChange={(e) => update("fatherOccupation", e.target.value)}>
                  <option value="">{isBn ? "নির্বাচন করুন" : "Select"}</option>
                  <option value="Service (Private)">Service (Private)</option>
                  <option value="Government Service">Government Service</option>
                  <option value="Business">Business</option>
                  <option value="Self-employed">Self-employed</option>
                  <option value="Homemaker">Homemaker</option>
                  <option value="Retired">Retired</option>
                  <option value="Not applicable / Deceased">Not applicable / Deceased</option>
                  <option value="Other">Other</option>
                </Select>
                {payload.fatherOccupation && !["Service (Private)","Government Service","Business","Self-employed","Homemaker","Retired","Not applicable / Deceased","Other"].includes(payload.fatherOccupation) ? (
                  <Input className="mt-2" value={payload.fatherOccupation === "Other" ? "" : (payload.fatherOccupation ?? "")} onChange={(e)=>update("fatherOccupation", e.target.value || "Other")} maxLength={120} placeholder={isBn ? "অন্যান্য (লিখুন)" : "Other (type)"} />
                ) : null}
              </Field>
                                            <Field label={t.fields.motherOccupation} htmlFor="motherOccupation" optionalLabel={t.common.optional}>
                <Select id="motherOccupation" value={["Service (Private)","Government Service","Business","Self-employed","Homemaker","Retired","Not applicable / Deceased","Other"].includes(payload.motherOccupation ?? "") ? (payload.motherOccupation as string) : (payload.motherOccupation ? "Other" : "")} onChange={(e) => update("motherOccupation", e.target.value)}>
                  <option value="">{isBn ? "নির্বাচন করুন" : "Select"}</option>
                  <option value="Service (Private)">Service (Private)</option>
                  <option value="Government Service">Government Service</option>
                  <option value="Business">Business</option>
                  <option value="Self-employed">Self-employed</option>
                  <option value="Homemaker">Homemaker</option>
                  <option value="Retired">Retired</option>
                  <option value="Not applicable / Deceased">Not applicable / Deceased</option>
                  <option value="Other">Other</option>
                </Select>
                {payload.motherOccupation && !["Service (Private)","Government Service","Business","Self-employed","Homemaker","Retired","Not applicable / Deceased","Other"].includes(payload.motherOccupation) ? (
                  <Input className="mt-2" value={payload.motherOccupation === "Other" ? "" : (payload.motherOccupation ?? "")} onChange={(e)=>update("motherOccupation", e.target.value || "Other")} maxLength={120} placeholder={isBn ? "অন্যান্য (লিখুন)" : "Other (type)"} />
                ) : null}
              </Field>
                <Field label={isBn ? "ভাইবোন আছে?" : "Do you have siblings?"} htmlFor="siblings" required error={errors.familyDetails}>
                  <Select
                    id="siblings"
                    value={payload.siblings === "No" ? "No" : payload.siblings.startsWith("Yes") ? "Yes" : payload.siblings ? "Yes" : ""}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === "No") update("siblings", "No");
                      else if (v === "Yes") update("siblings", payload.siblings.startsWith("Yes:") ? payload.siblings : "Yes");
                      else update("siblings", "");
                    }}
                  >
                    <option value="">{isBn ? "নির্বাচন করুন" : "Select"}</option>
                    <option value="Yes">{isBn ? "হ্যাঁ" : "Yes"}</option>
                    <option value="No">{isBn ? "না" : "No"}</option>
                  </Select>
                </Field>
              </div>
              {payload.siblings.startsWith("Yes") ? (
                <Field label={isBn ? "কতজন / বিবরণ (ঐচ্ছিক)" : "How many / details (optional)"} htmlFor="siblingsDetails" optionalLabel={t.common.optional}>
                  <Input
                    id="siblingsDetails"
                    value={payload.siblings === "Yes" ? "" : payload.siblings.replace(/^Yes:\s*/, "")}
                    onChange={(e) => {
                      const v = e.target.value.trimStart();
                      update("siblings", v ? `Yes: ${v}` : "Yes");
                    }}
                    maxLength={160}
                    placeholder={isBn ? "যেমন: ১ ভাই, ১ বোন" : "e.g. 1 brother, 1 sister"}
                  />
                </Field>
              ) : null}
              <div className="hidden">
              </div>
              {errors.familyDetails ? (
                <p className="text-xs font-medium text-sindoor">{errors.familyDetails}</p>
              ) : null}
            </Card>

            <Card className="space-y-5">
              <h2 className="font-display text-lg font-bold text-ink">
                {isBn ? "জীবনযাত্রা ও আগ্রহ" : "Lifestyle & interests"}
              </h2>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label={t.fields.diet} htmlFor="diet" required>
                  <Select
                    id="diet"
                    value={payload.diet ?? ""}
                    onChange={(e) => update("diet", (e.target.value || null) as InitialProfile["diet"])}
                  >
                    <option value="">{isBn ? "বেছে নিন" : "Select"}</option>
                    {DIETS.map((d) => (
                      <option key={d} value={d}>
                        {t.enums.diet[d]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t.fields.smoking} htmlFor="smoking" required error={errors.smoking}>
                  <Select
                    id="smoking"
                    value={payload.smoking ?? ""}
                    onChange={(e) =>
                      update("smoking", (e.target.value || null) as InitialProfile["smoking"])
                    }
                  >
                    <option value="">{isBn ? "বেছে নিন" : "Select"}</option>
                    {HABITS.map((h) => (
                      <option key={h} value={h}>
                        {t.enums.habit[h]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t.fields.drinking} htmlFor="drinking" required error={errors.drinking}>
                  <Select
                    id="drinking"
                    value={payload.drinking ?? ""}
                    onChange={(e) => update("drinking", (e.target.value || null) as InitialProfile["drinking"])}
                  >
                    {HABITS.map((h) => (
                      <option key={h} value={h}>
                        {t.enums.habit[h]}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <Field
                label={t.fields.interests}
                htmlFor="interestInput"
                required
                hint={t.onboarding.helpInterests}
                error={errors.interests}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {["Travel","Music","Movies","Reading","Cooking","Fitness","Photography","Art & Design","Cricket","Football","Badminton","Dance","Gardening","Technology","Pets","Foodie","Fashion","Spirituality","Volunteering","Yoga","Writing","Trekking"].map((opt) => {
                      const active = payload.interests.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => update("interests", active ? payload.interests.filter((x)=>x!==opt) : [...payload.interests, opt].slice(0,20))}
                          className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${active ? "border-ink bg-ink text-shankha" : "border-line bg-white text-ink hover:border-ink/40"}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      id="interestInput"
                      value={interestDraft}
                      onChange={(e) => setInterestDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === ",") {
                          e.preventDefault();
                          const trimmed = interestDraft.replace(/,$/, "").trim();
                          if (trimmed && !payload.interests.includes(trimmed)) {
                            update("interests", [...payload.interests, trimmed].slice(0, 20));
                          }
                          setInterestDraft("");
                        }
                      }}
                      placeholder={isBn ? "যেমন: বই পড়া, গান, ভ্রমণ" : "e.g. Reading, Music, Travel"}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        const parts = interestDraft
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean);
                        if (parts.length > 0) {
                          update(
                            "interests",
                            Array.from(new Set([...payload.interests, ...parts])).slice(0, 20),
                          );
                          setInterestDraft("");
                        }
                      }}
                    >
                      {isBn ? "যোগ করুন" : "Add"}
                    </Button>
                  </div>
                  {payload.interests.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {payload.interests.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() =>
                            update(
                              "interests",
                              payload.interests.filter((x) => x !== item),
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-full bg-mustard-soft px-3 py-1 text-xs font-medium text-ink hover:bg-mustard/30"
                        >
                          {item} ×
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              </Field>
            </Card>

            {/* Bengali Hindu Horoscope Section */}
            <Card className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-ink">
                  {isBn ? "কোষ্ঠী ও রাশিফল তথ্য (ঐচ্ছিক)" : "Horoscope & Koushthi details (Optional)"}
                </h2>
                <p className="mt-1 text-xs text-muted">
                  {isBn
                    ? "গোত্র, রাশি, নক্ষত্র বা মাঙ্গলিক তথ্য দিলে তা প্রোফাইলে দেখানো যাবে।"
                    : "Fill any traditional Bengali Hindu horoscope fields you wish to share."}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={isBn ? "গোত্র (Gotra)" : "Gotra"} htmlFor="gotra">
                  <Select
                    id="gotra"
                    value={payload.gotra}
                    onChange={(e) => update("gotra", e.target.value)}
                  >
                    <option value="">{isBn ? "বেছে নিন" : "Select Gotra"}</option>
                    {GOTRAS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={isBn ? "রাশি (Rashi)" : "Rashi"} htmlFor="rashi">
                  <Select
                    id="rashi"
                    value={payload.rashi}
                    onChange={(e) => update("rashi", e.target.value)}
                  >
                    <option value="">{isBn ? "বেছে নিন" : "Select Rashi"}</option>
                    {RASHIS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={isBn ? "নক্ষত্র (Nakshatra)" : "Nakshatra"} htmlFor="nakshatra">
                  <Select
                    id="nakshatra"
                    value={payload.nakshatra}
                    onChange={(e) => update("nakshatra", e.target.value)}
                  >
                    <option value="">{isBn ? "বেছে নিন" : "Select Nakshatra"}</option>
                    {NAKSHATRAS.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={isBn ? "মাঙ্গলিক অবস্থা" : "Manglik status"} htmlFor="manglikStatus">
                  <Select
                    id="manglikStatus"
                    value={payload.manglikStatus ?? ""}
                    onChange={(e) =>
                      update(
                        "manglikStatus",
                        (e.target.value || null) as InitialProfile["manglikStatus"],
                      )
                    }
                  >
                    <option value="">{isBn ? "বেছে নিন" : "Select"}</option>
                    {MANGLIK_STATUSES.map((m) => (
                      <option key={m} value={m}>
                        {m.replace(/_/g, " ")}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={isBn ? "জন্ম সময়" : "Birth time"} htmlFor="birthTime">
                  <Input
                    id="birthTime"
                    type="time"
                    value={payload.birthTime}
                    onChange={(e) => update("birthTime", e.target.value)}
                  />
                </Field>
                <Field label={isBn ? "জন্মস্থান" : "Birth place"} htmlFor="birthPlace">
                  <Input
                    id="birthPlace"
                    value={payload.birthPlace}
                    onChange={(e) => update("birthPlace", e.target.value)}
                    placeholder={isBn ? "যেমন: কলকাতা" : "e.g. Kolkata"}
                    maxLength={80}
                  />
                </Field>
              </div>

              <div className={cn(!hasHoroscopeData && "opacity-60")}>
                <Checkbox
                  checked={effectiveHoroscopeVisible}
                  disabled={!hasHoroscopeData}
                  onChange={(e) => update("horoscopeVisible", e.target.checked)}
                  label={
                    isBn
                      ? "আমার প্রোফাইলে কোষ্ঠী/রাশিফল তথ্য দেখান"
                      : "Show these horoscope details on my profile"
                  }
                />
                {!hasHoroscopeData ? (
                  <p className="mt-1 pl-7 text-xs text-muted">
                    {isBn
                      ? "এই বিকল্পটি চালু করতে অন্তত একটি রাশিফল তথ্য দিন।"
                      : "Fill at least one horoscope field above to enable this option."}
                  </p>
                ) : null}
              </div>
            </Card>
          </div>
        ) : null}

        {step === "photos" ? (
          <div className="space-y-5">
            <div>
              <p className="step-eyebrow">{isBn ? "ধাপ" : "Step"} 4</p>
              <h1 className="font-display text-2xl font-bold text-ink">{isBn ? "আপনার ছবি যোগ করুন" : "Add your photos"}</h1>
              <p className="mt-1 text-sm text-muted">{isBn ? "স্পষ্ট মুখের ছবি প্রোফাইলকে বিশ্বাসযোগ্য করে তোলে। পরে পার্টনার পছন্দ সেট করবেন।" : "Clear face photos build trust. You’ll set partner preferences next."}</p>
            </div>
            <Card className="space-y-4 p-5">
              <div className="flex items-start gap-3">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-mustard/30 text-ink"><Sparkles className="size-5" /></div>
                <div>
                  <p className="font-semibold text-ink">{isBn ? "কমপক্ষে ১টি ছবি দিন (সর্বোচ্চ ৫)" : "Add at least 1 photo (max 5)"}</p>
                  <p className="mt-1 text-sm text-muted">{isBn ? "সামনের মুখ, ভালো আলো, সাম্প্রতিক ছবি ব্যবহার করুন। এটি ডেটিং অ্যাপের মতো সহজ - পরে আরও ছবি যোগ করতে পারবেন।" : "Use a recent, well-lit front-facing photo. You can add more later, like any modern dating app."}</p>
                </div>
              </div>
              {profileId ? (
                <a href="/profile/photos" target="_blank" rel="noreferrer" className={buttonVariants({ variant: "primary" })}>
                  {isBn ? "ছবি আপলোড / ম্যানেজ করুন" : "Upload / manage photos"}
                </a>
              ) : (
                <div className="rounded-2xl border border-line bg-paper/60 p-4 text-sm text-muted">
                  {isBn ? "প্রোফাইল ড্রাফট সেভ হলে ছবি আপলোড করতে পারবেন। এখন ‘Save draft’ করে তারপর ছবি যোগ করুন, অথবা পরে প্রোফাইল থেকে যোগ করুন।" : "You can upload photos once your draft profile is saved. Save draft now, then add photos, or add them later from your profile."}
                  <div className="mt-3">
                    <button type="button" onClick={() => handleSave("draft")} className={buttonVariants({ variant: "outline", size: "sm" })}>
                      {isBn ? "ড্রাফট সেভ করুন" : "Save draft"}
                    </button>
                  </div>
                </div>
              )}
              <p className="text-xs text-muted">{isBn ? "টিপ: প্রথম ছবি আপনার প্রধান ছবি হবে।" : "Tip: Your first photo becomes your main photo."}</p>
            </Card>
          </div>
        ) : null}

        {step === "preferences" ? (
          <Card className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-ink">
                {t.onboarding.stepPreferences}
              </h1>
              <p className="mt-1 text-sm text-muted">{t.onboarding.step5Lead}</p>
            </div>

            {errors.preferences ? (
              <p className="rounded-xl border border-sindoor/30 bg-sindoor-soft px-3 py-2 text-xs text-sindoor">
                {errors.preferences}
              </p>
            ) : null}

            <div className="space-y-3 rounded-2xl border border-line bg-paper/60 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-ink">
                  {isBn ? "বয়সের পরিসর" : "Preferred age range"}
                </span>
                <span className="text-sm font-bold text-sindoor">
                  {payload.preferences.minAge} – {payload.preferences.maxAge} {t.common.years}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t.fields.minAge} htmlFor="prefMinAge">
                  <Select
                    id="prefMinAge"
                    value={String(payload.preferences.minAge)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updatePref("minAge", val);
                      if (val > payload.preferences.maxAge) updatePref("maxAge", val);
                    }}
                  >
                    {Array.from({ length: 53 }, (_, i) => 18 + i).map((age) => (
                      <option key={age} value={age}>
                        {age}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t.fields.maxAge} htmlFor="prefMaxAge">
                  <Select
                    id="prefMaxAge"
                    value={String(payload.preferences.maxAge)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updatePref("maxAge", val);
                      if (val < payload.preferences.minAge) updatePref("minAge", val);
                    }}
                  >
                    {Array.from({ length: 53 }, (_, i) => 18 + i)
                      .filter((age) => age >= payload.preferences.minAge)
                      .map((age) => (
                        <option key={age} value={age}>
                          {age}
                        </option>
                      ))}
                  </Select>
                </Field>
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-line bg-paper/60 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-ink">
                  {isBn ? "উচ্চতার পরিসর" : "Preferred height range"}
                </span>
                <span className="text-sm font-bold text-sindoor">
                  {formatInches(prefMinHeightIn, isBn)} – {formatInches(prefMaxHeightIn, isBn)}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={isBn ? "সর্বনিম্ন উচ্চতা" : "Minimum height"} htmlFor="prefMinHeight">
                  <Select
                    id="prefMinHeight"
                    value={String(prefMinHeightIn)}
                    onChange={(e) => {
                      const inc = Number(e.target.value);
                      const cm = feetInchesToCm(Math.floor(inc / 12), inc % 12);
                      updatePref("minHeightCm", cm);
                      if (inc > prefMaxHeightIn) updatePref("maxHeightCm", cm);
                    }}
                  >
                    {Array.from(
                      { length: MAX_HEIGHT_INCHES - MIN_HEIGHT_INCHES + 1 },
                      (_, i) => MIN_HEIGHT_INCHES + i,
                    ).map((inc) => (
                      <option key={inc} value={inc}>
                        {formatInches(inc, isBn)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={isBn ? "সর্বোচ্চ উচ্চতা" : "Maximum height"} htmlFor="prefMaxHeight">
                  <Select
                    id="prefMaxHeight"
                    value={String(prefMaxHeightIn)}
                    onChange={(e) => {
                      const inc = Number(e.target.value);
                      const cm = feetInchesToCm(Math.floor(inc / 12), inc % 12);
                      updatePref("maxHeightCm", cm);
                      if (inc < prefMinHeightIn) updatePref("minHeightCm", cm);
                    }}
                  >
                    {Array.from(
                      { length: MAX_HEIGHT_INCHES - MIN_HEIGHT_INCHES + 1 },
                      (_, i) => MIN_HEIGHT_INCHES + i,
                    )
                      .filter((inc) => inc >= prefMinHeightIn)
                      .map((inc) => (
                        <option key={inc} value={inc}>
                          {formatInches(inc, isBn)}
                        </option>
                      ))}
                  </Select>
                </Field>
              </div>
            </div>

            <Field label={t.fields.maritalStatuses} required>
              <div className="flex flex-wrap gap-2">
                {MARITAL_STATUSES.map((status) => {
                  const selected = payload.preferences.maritalStatuses.includes(status);
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() => {
                        const next = selected
                          ? payload.preferences.maritalStatuses.filter((s) => s !== status)
                          : [...payload.preferences.maritalStatuses, status];
                        updatePref("maritalStatuses", next);
                      }}
                      className={cn(
                        "rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
                        selected
                          ? "border-ink bg-ink text-shankha"
                          : "border-line bg-shankha text-ink hover:border-ink/40",
                      )}
                    >
                      {t.enums.marital[status]}
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field label={t.fields.castePreferences} hint={t.fields.castePreferencesHint}>
              <div className="flex flex-wrap gap-2">
                {CASTE_PREFERENCES.map((cp) => {
                  const selected = payload.preferences.castePreferences.includes(cp);
                  return (
                    <button
                      key={cp}
                      type="button"
                      onClick={() => {
                        if (cp === "any") {
                          updatePref("castePreferences", ["any"]);
                          return;
                        }
                        const withoutAny = payload.preferences.castePreferences.filter((c) => c !== "any");
                        const next = selected
                          ? withoutAny.filter((c) => c !== cp)
                          : [...withoutAny, cp];
                        updatePref("castePreferences", next.length > 0 ? next : ["any"]);
                      }}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition",
                        selected
                          ? "border-sindoor bg-sindoor text-shankha"
                          : "border-line bg-shankha text-ink hover:border-ink/40",
                      )}
                    >
                      {t.enums.castePref[cp]}
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field label={t.fields.educationLevels} required>
              <div className="flex flex-wrap gap-2">
                {EDUCATION_LEVELS.map((lvl) => {
                  const selected = payload.preferences.educationLevels.includes(lvl);
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() =>
                        updatePref(
                          "educationLevels",
                          selected
                            ? payload.preferences.educationLevels.filter((x) => x !== lvl)
                            : [...payload.preferences.educationLevels, lvl],
                        )
                      }
                      className={cn(
                        "min-h-11 rounded-[10px] border px-3.5 py-2 text-sm font-medium transition active:scale-[0.97]",
                        selected
                          ? "border-ink bg-mustard font-semibold text-ink"
                          : "border-line-strong bg-shankha text-ink hover:border-ink/50",
                      )}
                    >
                      {t.enums.education[lvl]}
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field label={t.fields.dietPreferences} required>
              <div className="flex flex-wrap gap-2">
                {DIETS.map((diet) => {
                  const selected = payload.preferences.dietPreferences.includes(diet);
                  return (
                    <button
                      key={diet}
                      type="button"
                      onClick={() =>
                        updatePref(
                          "dietPreferences",
                          selected
                            ? payload.preferences.dietPreferences.filter((x) => x !== diet)
                            : [...payload.preferences.dietPreferences, diet],
                        )
                      }
                      className={cn(
                        "min-h-11 rounded-[10px] border px-3.5 py-2 text-sm font-medium transition active:scale-[0.97]",
                        selected
                          ? "border-ink bg-mustard font-semibold text-ink"
                          : "border-line-strong bg-shankha text-ink hover:border-ink/50",
                      )}
                    >
                      {t.enums.diet[diet]}
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field label={t.fields.familyExpectations} htmlFor="familyExpectations">
              <Textarea
                id="familyExpectations"
                rows={2}
                value={payload.preferences.familyExpectations}
                onChange={(e) => updatePref("familyExpectations", e.target.value)}
                maxLength={800}
              />
            </Field>
          </Card>
        ) : null}

        {step === "review" ? (
          <Card className="space-y-5">
            <div>
              <h1 className="font-display text-2xl font-bold text-ink">{t.onboarding.reviewTitle}</h1>
              <p className="mt-1 text-sm text-muted">{t.onboarding.reviewPrivateNote}</p>
            </div>

            <dl className="divide-y divide-line rounded-2xl border border-line bg-paper/40 px-4 text-sm">
              <div className="flex justify-between py-3">
                <dt className="text-muted">{t.fields.displayName}</dt>
                <dd className="font-medium text-ink">{payload.displayName || "—"}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-muted">{t.fields.gender}</dt>
                <dd className="font-medium text-ink">{t.enums.gender[payload.gender]}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-muted">{t.profile.height}</dt>
                <dd className="font-medium text-ink">
                  {formatHeight(payload.heightCm)
                    ? formatInches(heightInches, isBn)
                    : "—"}
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-muted">{isBn ? "বর্তমান শহর" : "Current city"}</dt>
                <dd className="font-medium text-ink">
                  {[payload.currentCity, payload.currentState, payload.currentCountry]
                    .filter(Boolean)
                    .join(", ") || "—"}
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-muted">{isBn ? "আদি বাড়ি" : "Adi Bari"}</dt>
                <dd className="font-medium text-ink">
                  {[payload.hometownCity, payload.hometownState, payload.hometownCountry]
                    .filter(Boolean)
                    .join(", ") || "—"}
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-muted">{t.fields.settlementAreas}</dt>
                <dd className="font-medium text-ink">
                  {payload.settlementAreaIds.length > 0
                    ? payload.settlementAreaIds.map(locLabel).filter(Boolean).join(", ")
                    : isBn
                      ? "যেকোনো বৃহত্তর কলকাতা এলাকা"
                      : "Open across Greater Kolkata"}
                </dd>
              </div>
            </dl>

            {!embedded ? (
              <div className="space-y-2 rounded-2xl border border-line bg-paper/60 p-4">
                <Checkbox
                  checked={consent}
                  onChange={(e) => {
                    setConsent(e.target.checked);
                    setErrors({});
                  }}
                  label={t.onboarding.consentLabel}
                />
                {errors.consent ? (
                  <p className="text-xs font-medium text-sindoor">{errors.consent}</p>
                ) : null}
              </div>
            ) : null}
          </Card>
        ) : null}
      </main>

      {/* App-style fixed bottom navigation */}
      <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-black/10 bg-mustard/95 px-4 pb-[calc(0.875rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="shrink-0 px-4"
            disabled={saving !== null}
            onClick={() => handleSave("draft")}
          >
            {saving === "draft" ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Save className="size-4" aria-hidden />
            )}
            <span className="hidden sm:inline">{t.onboarding.saveDraft}</span>
          </Button>

          {stepIndex < steps.length - 1 ? (
            <Button
              type="button"
              size="lg"
              className="flex-1"
              disabled={nextDisabled || saving !== null}
              onClick={() => {
                if (validateStep(step)) {
                  setStepIndex((i) => i + 1);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }
              }}
            >
              <span>{t.common.continue}</span>
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          ) : (
            <Button
              type="button"
              size="lg"
              className="flex-1"
              disabled={saving !== null}
              onClick={() => handleSave(embedded ? "draft" : "submit")}
            >
              {saving === "submit" ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <CheckCircle2 className="size-4" aria-hidden />
              )}
              <span>{embedded ? t.onboarding.saveChanges : t.onboarding.publish}</span>
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}

function GateHinduStep({
  isBn,
  value,
  onChange,
}: {
  isBn: boolean;
  value: boolean | null;
  onChange: (val: boolean) => void;
}) {
  return (
    <Card className="space-y-6 py-8">
      <div className="space-y-2">
        <Badge tone="mustard">{isBn ? "প্রাথমিক যাচাই" : "Quick check"}</Badge>
        <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
          {isBn ? "আপনি কি হিন্দু?" : "Are you a Hindu?"}
        </h1>
        <p className="text-sm text-muted">
          {isBn
            ? "শুভসূত্র কেবল হিন্দু বাঙালি পরিবারগুলোর জন্য নিবেদিত একটি বিবাহের মঞ্চ।"
            : "Shubhoshutro is a dedicated matrimonial platform for Hindu Bengali families."}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <RadioCard
          name="gateHindu"
          value="yes"
          checked={value === true}
          onChange={() => onChange(true)}
          label={isBn ? "হ্যাঁ, আমি হিন্দু" : "Yes, I am Hindu"}
        />
        <RadioCard
          name="gateHindu"
          value="no"
          checked={value === false}
          onChange={() => onChange(false)}
          label={isBn ? "না" : "No"}
        />
      </div>

      {value === false ? (
        <div
          role="alert"
          className="rounded-2xl border border-sindoor/30 bg-sindoor-soft p-4 text-sm text-sindoor"
        >
          <p className="font-semibold">
            {isBn ? "আমাদের মঞ্চ কেবল হিন্দু বাঙালিদের জন্য" : "This platform is exclusively for Hindu Bengalis"}
          </p>
          <p className="mt-1 text-xs leading-relaxed">
            {isBn
              ? "শুভসূত্র কেবল হিন্দু বাঙালি বিবাহের জন্য তৈরি। আশা করি আপনি খুব শিগগিরই আপনার মনের মতো জীবনসঙ্গী খুঁজে পাবেন।"
              : "Shubhoshutro is built specifically for Hindu Bengali matrimony. We wish you all the best in finding your right partner soon."}
          </p>
        </div>
      ) : null}
    </Card>
  );
}

function GateKolkataStep({
  isBn,
  value,
  onChange,
}: {
  isBn: boolean;
  value: "yes_definitely" | "not_sure" | null;
  onChange: (val: "yes_definitely" | "not_sure") => void;
}) {
  return (
    <Card className="space-y-6 py-8">
      <div className="space-y-2">
        <Badge tone="mustard">{isBn ? "ভবিষ্যতের পরিকল্পনা" : "Settlement plan"}</Badge>
        <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
          {isBn
            ? "বিয়ের পর আপনি কি বৃহত্তর কলকাতা অঞ্চলে স্থায়ীভাবে বসবাস করতে চান?"
            : "Do you plan to settle in Greater Kolkata after marriage?"}
        </h1>
        <p className="text-sm text-muted">
          {isBn
            ? "আপনি বর্তমানে যেখানেই থাকুন না কেন, বিয়ের পর বৃহত্তর কলকাতায় সংসার গড়ার পরিকল্পনা থাকতে হবে।"
            : "Wherever you live today, members on Shubhoshutro intend to build their married life in Greater Kolkata."}
        </p>
      </div>

      <div className="grid gap-3">
        <RadioCard
          name="gateKolkata"
          value="yes_definitely"
          checked={value === "yes_definitely"}
          onChange={() => onChange("yes_definitely")}
          label={isBn ? "হ্যাঁ, অবশ্যই" : "Yes, definitely"}
          description={
            isBn
              ? "আমি বিয়ের পর বৃহত্তর কলকাতায় থাকতে ও সংসার গড়তে চাই।"
              : "I intend to live and build my married home in Greater Kolkata."
          }
        />
        <RadioCard
          name="gateKolkata"
          value="not_sure"
          checked={value === "not_sure"}
          onChange={() => onChange("not_sure")}
          label={isBn ? "এখনও নিশ্চিত নই" : "Not sure yet"}
        />
      </div>

      {value === "not_sure" ? (
        <div
          role="alert"
          className="rounded-2xl border border-sindoor/30 bg-sindoor-soft p-4 text-sm text-sindoor"
        >
          <p className="font-semibold">
            {isBn ? "এই অ্যাপটি কেবল বৃহত্তর কলকাতাকেন্দ্রিক" : "Greater Kolkata settlement required"}
          </p>
          <p className="mt-1 text-xs leading-relaxed">
            {isBn
              ? "এই অ্যাপটি কেবল সেইসব হিন্দু বাঙালিদের জন্য যাঁরা বিয়ের পর বৃহত্তর কলকাতায় স্থায়ী হতে চান। আশা করি আপনি শিগগিরই আপনার উপযুক্ত জীবনসঙ্গী খুঁজে পাবেন।"
              : "This app is only for Hindu Bengalis planning to settle in Greater Kolkata after marriage. We hope you find your right partner soon."}
          </p>
        </div>
      ) : null}
    </Card>
  );
}

function LocalityMultiPicker({
  locations,
  selected,
  onChange,
  locale,
}: {
  locations: (LocationOption & { label: string })[];
  selected: string[];
  onChange: (ids: string[]) => void;
  locale: "bn" | "en";
}) {
  const { t } = useI18n();
  const isBn = locale === "bn";
  const [query, setQuery] = useState("");
  const [zone, setZone] = useState<KolkataZone | "all">("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return locations.filter((loc) => {
      if (zone !== "all" && loc.zone !== zone) return false;
      if (!q) return true;
      return loc.name.toLowerCase().includes(q) || loc.nameBn.toLowerCase().includes(q);
    });
  }, [locations, query, zone]);

  const toggle = (id: string) => {
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isBn ? "এলাকা খুঁজুন (যেমন: যাদবপুর)…" : "Search areas (e.g. Jadavpur)…"}
            className="pl-9"
          />
        </div>
        <Select
          value={zone}
          onChange={(e) => setZone(e.target.value as KolkataZone | "all")}
          className="w-auto"
        >
          <option value="all">{t.search.anyZone}</option>
          {KOLKATA_ZONES.map((z) => (
            <option key={z} value={z}>
              {t.enums.zone[z]}
            </option>
          ))}
        </Select>
      </div>

      <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto rounded-2xl border border-line bg-paper/40 p-3">
        {filtered.map((loc) => {
          const isSelected = selected.includes(loc.id);
          return (
            <button
              key={loc.id}
              type="button"
              onClick={() => toggle(loc.id)}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-[10px] border px-3.5 py-2 text-sm font-medium transition active:scale-[0.97]",
                isSelected
                  ? "border-ink bg-mustard font-semibold text-ink"
                  : "border-line-strong bg-shankha text-ink hover:border-ink/50",
              )}
            >
              {isSelected ? <Check className="size-3" aria-hidden /> : null}
              <span>{loc.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
