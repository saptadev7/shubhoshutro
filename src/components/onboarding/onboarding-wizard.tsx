"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Loader2,
  LogOut,
  MapPin,
  Save,
  UserRound,
  UsersRound,
  ListChecks,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { Checkbox, Field, FormSection, Input, RadioCard, Select, Textarea } from "@/components/ui/form";
import { useI18n } from "@/lib/i18n/client";
import { interpolate } from "@/lib/i18n/interpolate";
import { saveProfileAction } from "@/app/actions/profile";
import { logoutAction } from "@/app/actions/auth";
import type { ProfilePayload } from "@/lib/validation";
import { calculateAge, minLegalAge } from "@/lib/format";
import {
  DIETS,
  EDUCATION_LEVELS,
  EMPLOYMENT_TYPES,
  FAMILY_TYPES,
  GENDERS,
  HABITS,
  INCOME_RANGES,
  KOLKATA_ZONES,
  MARITAL_STATUSES,
  SETTLEMENT_INTENTIONS,
  SETTLEMENT_TIMELINES,
  CASTES,
  CASTE_PREFERENCES,
  type KolkataZone,
} from "@/lib/domain/constants";
import { LocationDetector } from "@/components/app/location-detector";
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
  settlementRequired: boolean;
  dietPreferences: import("@/lib/domain/constants").Diet[];
  communityPreferences: string[];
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
  fatherOccupation: string;
  motherOccupation: string;
  siblings: string;
  familyLocation: string;
  diet: import("@/lib/domain/constants").Diet | null;
  smoking: import("@/lib/domain/constants").Habit | null;
  drinking: import("@/lib/domain/constants").Habit;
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

const STEPS = ["kolkata", "basic", "career", "family", "preferences", "review"] as const;
type StepKey = (typeof STEPS)[number];

const STEP_META: { key: StepKey; icon: React.ElementType }[] = [
  { key: "kolkata", icon: MapPin },
  { key: "basic", icon: UserRound },
  { key: "career", icon: Briefcase },
  { key: "family", icon: UsersRound },
  { key: "preferences", icon: ListChecks },
  { key: "review", icon: CheckCircle2 },
];

function emptyPayload(): InitialProfile {
  return {
    displayName: "",
    fullName: "",
    dateOfBirth: "",
    gender: "female",
    heightCm: null,
    maritalStatus: "never_married",
    community: "",
    about: "",
    livesInKolkata: true,
    caste: null,
    currentLocalityId: "",
    currentCity: "Kolkata",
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
    settlementTimeline: "already_in_kolkata",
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
    fatherOccupation: "",
    motherOccupation: "",
    siblings: "",
    familyLocation: "",
    diet: null,
    smoking: null,
    drinking: "prefer_not_to_say",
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
  const [payload, setPayload] = useState<InitialProfile>(initial ?? emptyPayload());
  const [stepIndex, setStepIndex] = useState(0);
  const [saving, setSaving] = useState<"draft" | "submit" | null>(null);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [interestDraft, setInterestDraft] = useState("");

  const step = STEPS[stepIndex];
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
  const updatePref = <K extends keyof InitialProfile["preferences"]>(
    key: K,
    value: InitialProfile["preferences"][K],
  ) => {
    setPayload((prev) => ({ ...prev, preferences: { ...prev.preferences, [key]: value } }));
  };

  const validateStep = (index: number): boolean => {
    const next: Record<string, string> = {};
    if (index === 0) {
      if (payload.settlementIntention === "no_elsewhere") {
        next.settlementIntention = isBn
          ? "শুভসূত্র বৃহত্তর কলকাতায় স্থায়ী হতে চাওয়া সদস্যদের জন্য। অনুগ্রহ করে আপনার পরিকল্পনা যাচাই করুন।"
          : "Shubhoshutro is exclusively for members intending to settle in Greater Kolkata.";
      }
      if (!payload.livesInKolkata && !payload.willingToSettleInKolkata && payload.settlementIntention === "no_elsewhere") {
        next.willingToSettleInKolkata = t.onboarding.chooseAtLeastOne;
      }
      if (payload.livesInKolkata && !payload.currentLocalityId) next.currentLocalityId = t.onboarding.chooseAtLeastOne;
      if (!payload.livesInKolkata && !payload.currentCity?.trim()) next.currentCity = t.onboarding.missingBasics;
    }
    if (index === 1) {
      if (payload.displayName.trim().length < 2) next.displayName = t.onboarding.missingDisplayName;
      if ((payload.fullName ?? "").trim().length < 2) next.fullName = t.onboarding.missingBasics;
      if (!payload.dateOfBirth) next.dateOfBirth = t.onboarding.missingBasics;
      else {
        const age = calculateAge(payload.dateOfBirth);
        if (age < minLegalAge(payload.gender) || age > 80) next.dateOfBirth = t.onboarding.invalidAge;
      }
      if (!payload.heightCm) next.heightCm = t.onboarding.missingBasics;
      if (payload.about.trim().length < 40) next.about = isBn ? "অন্তত ৪০ অক্ষরের একটি পরিচিতি লিখুন।" : "Write at least 40 characters about yourself.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const goNext = () => {
    if (!validateStep(stepIndex)) return;
    setStepIndex((prev) => Math.min(STEPS.length - 1, prev + 1));
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const goBack = () => {
    setErrors({});
    setStepIndex((prev) => Math.max(0, prev - 1));
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const addInterests = (raw: string) => {
    const parts = raw
      .split(/[,\n]/)
      .map((value) => value.trim())
      .filter(Boolean)
      .slice(0, 20);
    if (parts.length === 0) return;
    update("interests", Array.from(new Set([...payload.interests, ...parts])).slice(0, 20));
    setInterestDraft("");
  };

  const normalizePayload = (): ProfilePayload => {
    let caste: import("@/lib/domain/constants").Caste | null = null;
    if (payload.caste && payload.caste.trim()) {
      const validCastes = [
        "brahmin",
        "kayastha",
        "baidya",
        "mahishya",
        "sadgop",
        "tanti",
        "namoshudra",
        "other_hindu_bengali",
        "inter_caste",
        "prefer_not_to_say",
      ];
      if (validCastes.includes(payload.caste)) {
        caste = payload.caste as import("@/lib/domain/constants").Caste;
      } else if (payload.caste === "prefer_not_to_say") {
        caste = "prefer_not_to_say";
      }
    }
    return {
      ...payload,
      heightCm: payload.heightCm || null,
      currentLocalityId: payload.currentLocalityId || null,
      fullName: payload.fullName ?? "",
      currentCity: payload.currentCity ?? "",
      currentState: payload.currentState ?? null,
      currentCountry: payload.currentCountry || "India",
      currentDistrict: payload.currentDistrict ?? null,
      currentNeighbourhood: payload.currentNeighbourhood ?? null,
      currentPostalCode: payload.currentPostalCode ?? null,
      locationConfirmed: payload.locationConfirmed,
      hometownCity: payload.hometownCity || null,
      hometownState: payload.hometownState || null,
      hometownCountry: payload.hometownCountry || "India",
      settlementIntention: payload.settlementIntention,
      workLocation: payload.workLocation ?? "",
      caste,
      interests: payload.interests.map((value) => value.slice(0, 40)),
    };
  };

  const persist = async (mode: "draft" | "submit") => {
    if (mode === "submit") {
      for (let index = 0; index < STEPS.length - 1; index += 1) {
        if (!validateStep(index)) {
          setStepIndex(index);
          toast.error(t.onboarding.saveFailed);
          return;
        }
      }
      if (!consent) {
        toast.error(t.onboarding.consentRequired);
        return;
      }
      if (payload.settlementAreaIds.length === 0) {
        toast.error(isBn ? "বিয়ের পরে বসবাসের অন্তত একটি এলাকা বেছে নিন।" : "Choose at least one preferred area after marriage.");
        setStepIndex(0);
        return;
      }
      if (!payload.qualification || !payload.occupation?.trim()) {
        toast.error(isBn ? "শিক্ষা ও পেশার তথ্য সম্পূর্ণ করুন।" : "Please complete your education and occupation.");
        setStepIndex(2);
        return;
      }
      if (!payload.familyType || payload.familyIntro.trim().length < 20 || !payload.diet || payload.interests.length === 0) {
        toast.error(isBn ? "পরিবার ও জীবনযাত্রার তথ্য সম্পূর্ণ করুন।" : "Please complete your family and lifestyle details.");
        setStepIndex(3);
        return;
      }
    }
    setSaving(mode);
    try {
      const result = await saveProfileAction(normalizePayload(), {
        submit: mode === "submit",
        profileId: profileId ?? undefined,
      });
      if (!result?.ok) {
        if (result?.code === "phone_verification_required") {
          toast.error(
            isBn
              ? "প্রোফাইল জমা দেওয়ার আগে উপরে মোবাইল নম্বর OTP দিয়ে যাচাই করুন।"
              : "Please verify your mobile number via OTP above before submitting.",
          );
        } else if (result?.code === "incomplete" && result.message) {
          toast.error(
            isBn
              ? `এই তথ্যটি সম্পূর্ণ করুন: ${result.message}`
              : `Please complete this field: ${result.message}`,
          );
        } else {
          toast.error(t.onboarding.saveFailed);
        }
        return;
      }
      if (mode === "draft") {
        toast.success(t.onboarding.draftSaved);
        router.replace(afterSaveHref);
        router.refresh();
      } else {
        toast.success(isBn ? "প্রোফাইল পর্যালোচনার জন্য পাঠানো হয়েছে।" : "Profile submitted for review.");
        router.replace(afterSaveHref);
        router.refresh();
      }
    } catch {
      toast.error(t.onboarding.saveFailed);
    } finally {
      setSaving(null);
    }
  };

  const stepTitle = (key: StepKey) =>
    ({
      kolkata: t.onboarding.stepKolkata,
      basic: t.onboarding.stepBasic,
      career: t.onboarding.stepCareer,
      family: t.onboarding.stepFamily,
      preferences: t.onboarding.stepPreferences,
      review: t.onboarding.stepReview,
    })[key];
  const stepLead = (key: StepKey) =>
    ({
      kolkata: t.onboarding.step1Lead,
      basic: t.onboarding.step2Lead,
      career: t.onboarding.step3Lead,
      family: t.onboarding.step4Lead,
      preferences: t.onboarding.step5Lead,
      review: t.onboarding.step6Lead,
    })[key];

  const groupedLocations = KOLKATA_ZONES.map((zone) => ({
    zone,
    items: activeLocations.filter((location) => location.zone === zone),
  })).filter((group) => group.items.length > 0);

  return (
    <div className={cn(!embedded && "min-h-dvh bg-paper/50")}>
      {!embedded ? (
        <header className="sticky top-0 z-30 border-b border-line bg-shankha/95 backdrop-blur-md">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <Logo href="/login" variant="dark" className="w-32 sm:w-36" />
            <div className="flex items-center gap-3">
              {isResume ? (
                <Link href="/home" className="hidden text-xs font-medium text-muted hover:text-ink sm:block">
                  {t.onboarding.backToApp}
                </Link>
              ) : null}
              <LanguageSwitcher />
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-shankha px-3 text-xs font-medium text-muted transition-colors hover:border-sindoor hover:text-sindoor"
                >
                  <LogOut className="size-3.5" aria-hidden />
                  {t.nav.signOut}
                </button>
              </form>
            </div>
          </div>
        </header>
      ) : null}

      <div className={cn("mx-auto w-full max-w-6xl", embedded ? "" : "px-4 py-7 sm:px-6 sm:py-10")}>
        <div className="mb-6 max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-sindoor">
            {isResume ? (isBn ? "প্রোফাইল সম্পাদনা" : "EDIT PROFILE") : t.onboarding.kicker}
          </p>
          <h1 className="mt-2 font-editorial text-3xl font-bold leading-tight text-ink sm:text-4xl">
            {isResume ? t.onboarding.editTitle : t.onboarding.title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {isResume ? t.onboarding.editSubtitle : t.onboarding.subtitle}
          </p>
        </div>

        {rejectionReason ? (
          <div className="mb-6 rounded-2xl border border-sindoor/30 bg-sindoor-soft px-4 py-3 text-sm text-sindoor">
            <span className="font-bold">{t.home.rejectedTitle}: </span>
            {rejectionReason}
          </div>
        ) : null}

        {/* Stepper */}
        <ol className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-6 sm:px-0">
          {STEP_META.map((meta, index) => {
            const done = index < stepIndex;
            const active = index === stepIndex;
            return (
              <li key={meta.key} className="min-w-[6.7rem] flex-1 sm:min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    if (index < stepIndex) {
                      setErrors({});
                      setStepIndex(index);
                    }
                  }}
                  disabled={index > stepIndex}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors",
                    active
                      ? "border-ink bg-ink text-shankha"
                      : done
                        ? "border-mustard bg-mustard-soft text-ink"
                        : "border-line bg-shankha/60 text-muted",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                      active ? "bg-mustard text-ink" : done ? "bg-ink text-shankha" : "bg-paper text-muted",
                    )}
                  >
                    {done ? <Check className="size-3" strokeWidth={3} aria-hidden /> : index + 1}
                  </span>
                  <span className="truncate text-[11px] font-semibold leading-tight">{stepTitle(meta.key)}</span>
                </button>
              </li>
            );
          })}
        </ol>

        <Card className="overflow-hidden">
          <div className="border-b border-line bg-shankha px-5 py-5 sm:px-8 sm:py-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
              {interpolate(t.common.stepOf, { current: stepIndex + 1, total: STEPS.length })}
            </p>
            <h2 className="mt-1.5 font-editorial text-2xl font-bold text-ink">{stepTitle(step)}</h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">{stepLead(step)}</p>
          </div>

          <div className="space-y-7 p-5 sm:p-8">
            {step === "kolkata" ? (
              <>
                <FormSection title={isBn ? "১. বর্তমান বসবাস (সারা বিশ্ব)" : "1. Current residence (worldwide)"}>
                  <LocationDetector
                    locale={locale}
                    value={{
                      currentCountry: payload.currentCountry,
                      currentState: payload.currentState,
                      currentCity: payload.currentCity || null,
                      currentDistrict: payload.currentDistrict,
                      currentNeighbourhood: payload.currentNeighbourhood,
                      currentPostalCode: payload.currentPostalCode,
                      locationConfirmed: payload.locationConfirmed,
                    }}
                    onChange={(nextLoc) => {
                      setPayload((prev) => ({
                        ...prev,
                        currentCountry: nextLoc.currentCountry,
                        currentState: nextLoc.currentState,
                        currentCity: nextLoc.currentCity ?? "",
                        currentDistrict: nextLoc.currentDistrict,
                        currentNeighbourhood: nextLoc.currentNeighbourhood,
                        currentPostalCode: nextLoc.currentPostalCode,
                        locationConfirmed: nextLoc.locationConfirmed,
                      }));
                    }}
                    onKolkataLocalityDetected={(localityId) => {
                      if (localityId) {
                        setPayload((prev) => ({
                          ...prev,
                          livesInKolkata: true,
                          currentLocalityId: localityId,
                        }));
                      }
                    }}
                  />

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <RadioCard
                      name="livesInKolkata"
                      checked={payload.livesInKolkata}
                      onChange={() => update("livesInKolkata", true)}
                      label={isBn ? "হ্যাঁ, এখন বৃহত্তর কলকাতায় থাকি" : "Yes, I currently live in Greater Kolkata"}
                    />
                    <RadioCard
                      name="livesInKolkata"
                      checked={!payload.livesInKolkata}
                      onChange={() => update("livesInKolkata", false)}
                      label={isBn ? "না, বৃহত্তর কলকাতার বাইরে থাকি" : "No, I currently live outside Greater Kolkata"}
                    />
                  </div>
                  {payload.livesInKolkata ? (
                    <Field label={t.fields.currentLocality} htmlFor="currentLocality" required error={errors.currentLocalityId}>
                      <Select
                        id="currentLocality"
                        value={payload.currentLocalityId ?? ""}
                        onChange={(event) => update("currentLocalityId", event.target.value)}
                        aria-invalid={Boolean(errors.currentLocalityId)}
                      >
                        <option value="">{t.onboarding.selectArea}</option>
                        {groupedLocations.map((group) => (
                          <optgroup key={group.zone} label={t.enums.zone[group.zone as KolkataZone]}>
                            {group.items.map((location) => (
                              <option key={location.id} value={location.id}>{location.label}</option>
                            ))}
                          </optgroup>
                        ))}
                      </Select>
                    </Field>
                  ) : (
                    <Field label={t.fields.currentCity} htmlFor="currentCityFallback" required error={errors.currentCity}>
                      <Input
                        id="currentCityFallback"
                        value={payload.currentCity ?? ""}
                        onChange={(event) => update("currentCity", event.target.value)}
                        placeholder={isBn ? "যেমন: মুম্বাই, লন্ডন, টরন্টো, দুর্গাপুর" : "e.g. Mumbai, London, Toronto, Durgapur"}
                        maxLength={80}
                      />
                    </Field>
                  )}
                </FormSection>

                <FormSection title={isBn ? "২. আদি বাড়ি / হোমটাউন (সারা বিশ্ব)" : "2. Hometown (worldwide)"}>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label={isBn ? "হোমটাউন শহর" : "Hometown city"} htmlFor="hometownCity" optionalLabel={t.common.optional}>
                      <Input
                        id="hometownCity"
                        value={payload.hometownCity}
                        onChange={(e) => update("hometownCity", e.target.value)}
                        placeholder={isBn ? "যেমন: কলকাতা, আসানসোল" : "e.g. Kolkata, Asansol"}
                        maxLength={80}
                      />
                    </Field>
                    <Field label={isBn ? "রাজ্য / প্রদেশ" : "State / Province"} htmlFor="hometownState" optionalLabel={t.common.optional}>
                      <Input
                        id="hometownState"
                        value={payload.hometownState}
                        onChange={(e) => update("hometownState", e.target.value)}
                        placeholder={isBn ? "যেমন: পশ্চিমবঙ্গ" : "e.g. West Bengal"}
                        maxLength={80}
                      />
                    </Field>
                    <Field label={isBn ? "দেশ" : "Country"} htmlFor="hometownCountry" optionalLabel={t.common.optional}>
                      <Input
                        id="hometownCountry"
                        value={payload.hometownCountry}
                        onChange={(e) => update("hometownCountry", e.target.value)}
                        placeholder="India"
                        maxLength={80}
                      />
                    </Field>
                  </div>
                </FormSection>

                <FormSection title={isBn ? "৩. বিয়ের পরে বৃহত্তর কলকাতায় বসবাসের পরিকল্পনা" : "3. Do you intend to settle in Greater Kolkata after marriage?"}>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {SETTLEMENT_INTENTIONS.map((intent) => {
                      const labelMap = isBn
                        ? {
                            yes_definitely: "হ্যাঁ, অবশ্যই কলকাতায় থাকব",
                            open_to_settling: "কলকাতায় স্থায়ী হতে আগ্রহী",
                            not_sure: "এখনও নিশ্চিত নই",
                            no_elsewhere: "না, অন্য কোথাও থাকার পরিকল্পনা",
                          }
                        : {
                            yes_definitely: "Yes, definitely",
                            open_to_settling: "Open to settling there",
                            not_sure: "Not sure yet",
                            no_elsewhere: "No, I intend to settle elsewhere",
                          };
                      return (
                        <RadioCard
                          key={intent}
                          name="settlementIntention"
                          checked={payload.settlementIntention === intent}
                          onChange={() => {
                            update("settlementIntention", intent);
                            update("willingToSettleInKolkata", intent !== "no_elsewhere");
                          }}
                          label={labelMap[intent]}
                        />
                      );
                    })}
                  </div>
                  {errors.settlementIntention ? (
                    <p className="text-xs font-medium text-sindoor" role="alert">{errors.settlementIntention}</p>
                  ) : null}
                  {errors.willingToSettleInKolkata ? (
                    <p className="text-xs font-medium text-sindoor" role="alert">{errors.willingToSettleInKolkata}</p>
                  ) : null}
                  <p className="rounded-xl border border-line bg-paper px-3.5 py-2.5 text-xs leading-relaxed text-muted">
                    {t.onboarding.helpKolkata}
                  </p>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={t.fields.settlementTimeline} htmlFor="timeline">
                      <Select
                        id="timeline"
                        value={payload.settlementTimeline}
                        onChange={(event) => update("settlementTimeline", event.target.value as InitialProfile["settlementTimeline"])}
                      >
                        {SETTLEMENT_TIMELINES.map((timeline) => (
                          <option key={timeline} value={timeline}>{t.enums.timeline[timeline]}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label={t.fields.workLocation} htmlFor="workLocation" optionalLabel={t.common.optional}>
                      <Input
                        id="workLocation"
                        value={payload.workLocation ?? ""}
                        onChange={(event) => update("workLocation", event.target.value)}
                        placeholder={isBn ? "যেমন: সল্টলেক সেক্টর ৫, কলকাতা" : "e.g. Salt Lake Sector 5, Kolkata"}
                        maxLength={120}
                      />
                    </Field>
                  </div>

                  <Checkbox
                    checked={payload.openToRelocateWithinKolkata}
                    onChange={(event) => update("openToRelocateWithinKolkata", event.target.checked)}
                    label={t.fields.openToRelocateWithinKolkata}
                  />

                  <AreaPicker
                    label={t.fields.settlementAreas}
                    hint={t.onboarding.helpSettlementAreas}
                    groups={groupedLocations}
                    selected={payload.settlementAreaIds}
                    onChange={(ids) => update("settlementAreaIds", ids)}
                    zoneNames={t.enums.zone}
                    selectedLabel={t.onboarding.selectedCount}
                  />
                </FormSection>
              </>
            ) : null}

            {step === "basic" ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t.fields.displayName} htmlFor="displayName" required error={errors.displayName} hint={isBn ? "যে নামটি অন্য সদস্যরা দেখবেন" : "The name other members will see"}>
                    <Input
                      id="displayName"
                      value={payload.displayName}
                      onChange={(event) => update("displayName", event.target.value)}
                      maxLength={50}
                      placeholder={isBn ? "যেমন: অনন্যা" : "e.g. Ananya"}
                      aria-invalid={Boolean(errors.displayName)}
                    />
                  </Field>
                  <Field label={t.fields.fullName} htmlFor="fullName" required error={errors.fullName} hint={isBn ? "কখনও প্রকাশ্যে দেখানো হয় না" : "Never shown publicly"}>
                    <Input
                      id="fullName"
                      value={payload.fullName ?? ""}
                      onChange={(event) => update("fullName", event.target.value)}
                      maxLength={100}
                      autoComplete="name"
                      aria-invalid={Boolean(errors.fullName)}
                    />
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label={t.onboarding.dobLabel} htmlFor="dob" required error={errors.dateOfBirth} hint={t.onboarding.ageHint} className="sm:col-span-1">
                    <Input
                      id="dob"
                      type="date"
                      value={payload.dateOfBirth}
                      max={new Date().toISOString().slice(0, 10)}
                      onChange={(event) => update("dateOfBirth", event.target.value)}
                      aria-invalid={Boolean(errors.dateOfBirth)}
                    />
                  </Field>
                  <Field label={t.fields.gender} htmlFor="gender" required>
                    <Select
                      id="gender"
                      value={payload.gender}
                      onChange={(event) => update("gender", event.target.value as InitialProfile["gender"])}
                    >
                      {GENDERS.map((gender) => (
                        <option key={gender} value={gender}>{t.enums.gender[gender]}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={t.fields.maritalStatus} htmlFor="maritalStatus" required>
                    <Select
                      id="maritalStatus"
                      value={payload.maritalStatus}
                      onChange={(event) => update("maritalStatus", event.target.value as InitialProfile["maritalStatus"])}
                    >
                      {MARITAL_STATUSES.map((status) => (
                        <option key={status} value={status}>{t.enums.marital[status]}</option>
                      ))}
                    </Select>
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label={t.fields.heightCm} htmlFor="heightCm" required error={errors.heightCm}>
                    <Input
                      id="heightCm"
                      type="number"
                      inputMode="numeric"
                      min={120}
                      max={220}
                      value={payload.heightCm ?? ""}
                      onChange={(event) => update("heightCm", event.target.value ? Number(event.target.value) : null)}
                      placeholder={isBn ? "যেমন: ১৬৫" : "e.g. 165"}
                      aria-invalid={Boolean(errors.heightCm)}
                    />
                  </Field>
                  <Field label={t.fields.community} htmlFor="community" optionalLabel={t.common.optional}>
                    <Input
                      id="community"
                      value={payload.community ?? ""}
                      onChange={(event) => update("community", event.target.value)}
                      placeholder={isBn ? "যেমন: কায়স্থ, ব্রাহ্মণ, বণিক" : "e.g. Kayastha, Brahmin, Banik"}
                      maxLength={60}
                    />
                  </Field>
                  <Field label={t.fields.caste} htmlFor="caste" optionalLabel={t.common.optional} hint={t.fields.casteHint}>
                    <Select
                      id="caste"
                      value={payload.caste ?? ""}
                      onChange={(event) => update("caste", event.target.value || null)}
                    >
                      <option value="">{isBn ? "নির্বাচন করুন" : "Select"}</option>
                      {CASTES.map((value) => (
                        <option key={value} value={value}>{t.enums.caste[value]}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={isBn ? "মাতৃভাষা" : "Mother tongue"}>
                    <Input value={isBn ? "বাংলা" : "Bengali"} disabled readOnly />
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
                    rows={5}
                    value={payload.about}
                    onChange={(event) => update("about", event.target.value)}
                    maxLength={2000}
                    placeholder={
                      isBn
                        ? "আপনার ব্যক্তিত্ব, মূল্যবোধ, পরিবার ও জীবনসঙ্গী সম্পর্কে আপনার প্রত্যাশা সম্পর্কে লিখুন…"
                        : "Tell potential matches about your personality, values, family and what you hope for in a life partner…"
                    }
                    aria-invalid={Boolean(errors.about)}
                  />
                </Field>
              </>
            ) : null}

            {step === "career" ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t.fields.qualification} htmlFor="qualification" required>
                    <Select
                      id="qualification"
                      value={payload.qualification ?? ""}
                      onChange={(event) => update("qualification", (event.target.value || null) as InitialProfile["qualification"])}
                    >
                      <option value="">{isBn ? "নির্বাচন করুন" : "Select"}</option>
                      {EDUCATION_LEVELS.map((level) => (
                        <option key={level} value={level}>{t.enums.education[level]}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={t.fields.institution} htmlFor="institution" optionalLabel={t.common.optional}>
                    <Input
                      id="institution"
                      value={payload.institution ?? ""}
                      onChange={(event) => update("institution", event.target.value)}
                      placeholder={isBn ? "যেমন: যাদবপুর বিশ্ববিদ্যালয়" : "e.g. Jadavpur University"}
                      maxLength={120}
                    />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t.fields.occupation} htmlFor="occupation" required>
                    <Input
                      id="occupation"
                      value={payload.occupation ?? ""}
                      onChange={(event) => update("occupation", event.target.value)}
                      placeholder={isBn ? "যেমন: সফটওয়্যার ইঞ্জিনিয়ার" : "e.g. Software engineer"}
                      maxLength={120}
                    />
                  </Field>
                  <Field label={t.fields.employer} htmlFor="employer" optionalLabel={t.common.optional}>
                    <Input
                      id="employer"
                      value={payload.employer ?? ""}
                      onChange={(event) => update("employer", event.target.value)}
                      placeholder={isBn ? "প্রতিষ্ঠানের নাম" : "Organisation name"}
                      maxLength={120}
                    />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t.fields.employmentType} htmlFor="employmentType" optionalLabel={t.common.optional}>
                    <Select
                      id="employmentType"
                      value={payload.employmentType ?? ""}
                      onChange={(event) => update("employmentType", (event.target.value || null) as InitialProfile["employmentType"])}
                    >
                      <option value="">{isBn ? "নির্বাচন করুন" : "Select"}</option>
                      {EMPLOYMENT_TYPES.map((type) => (
                        <option key={type} value={type}>{t.enums.employment[type]}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={t.fields.incomeRange} htmlFor="incomeRange" optionalLabel={t.common.optional} hint={isBn ? "আপনি চাইলে এটি গোপন রাখতে পারেন" : "You may prefer not to say"}>
                    <Select
                      id="incomeRange"
                      value={payload.incomeRange ?? ""}
                      onChange={(event) => update("incomeRange", (event.target.value || null) as InitialProfile["incomeRange"])}
                    >
                      <option value="">{isBn ? "নির্বাচন করুন" : "Select"}</option>
                      {INCOME_RANGES.map((range) => (
                        <option key={range} value={range}>{t.enums.income[range]}</option>
                      ))}
                    </Select>
                  </Field>
                </div>
              </>
            ) : null}

            {step === "family" ? (
              <>
                <FormSection title={t.fields.familyIntro}>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={t.fields.familyType} htmlFor="familyType" required>
                      <Select
                        id="familyType"
                        value={payload.familyType ?? ""}
                        onChange={(event) => update("familyType", (event.target.value || null) as InitialProfile["familyType"])}
                      >
                        <option value="">{isBn ? "নির্বাচন করুন" : "Select"}</option>
                        {FAMILY_TYPES.map((type) => (
                          <option key={type} value={type}>{t.enums.familyType[type]}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label={t.fields.familyLocation} htmlFor="familyLocation" optionalLabel={t.common.optional}>
                      <Input
                        id="familyLocation"
                        value={payload.familyLocation ?? ""}
                        onChange={(event) => update("familyLocation", event.target.value)}
                        placeholder={isBn ? "যেমন: বেহালা, কলকাতা" : "e.g. Behala, Kolkata"}
                        maxLength={120}
                      />
                    </Field>
                  </div>
                  <Field
                    label={t.fields.familyIntro}
                    htmlFor="familyIntro"
                    required
                    hint={interpolate(t.onboarding.charCount, { count: payload.familyIntro.length, max: 2000 })}
                  >
                    <Textarea
                      id="familyIntro"
                      rows={4}
                      value={payload.familyIntro}
                      onChange={(event) => update("familyIntro", event.target.value)}
                      maxLength={2000}
                      placeholder={isBn ? "পরিবারের সদস্য, পেশা, মূল্যবোধ ও পরিবারের আবহাওয়া সম্পর্কে লিখুন…" : "Describe your family members, their occupations, values and home atmosphere…"}
                    />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field label={t.fields.fatherOccupation} htmlFor="fatherOccupation" optionalLabel={t.common.optional}>
                      <Input id="fatherOccupation" value={payload.fatherOccupation ?? ""} onChange={(event) => update("fatherOccupation", event.target.value)} maxLength={120} />
                    </Field>
                    <Field label={t.fields.motherOccupation} htmlFor="motherOccupation" optionalLabel={t.common.optional}>
                      <Input id="motherOccupation" value={payload.motherOccupation ?? ""} onChange={(event) => update("motherOccupation", event.target.value)} maxLength={120} />
                    </Field>
                    <Field label={t.fields.siblings} htmlFor="siblings" optionalLabel={t.common.optional}>
                      <Input id="siblings" value={payload.siblings ?? ""} onChange={(event) => update("siblings", event.target.value)} maxLength={160} placeholder={isBn ? "যেমন: এক দিদি, বিবাহিত" : "e.g. One elder sister, married"} />
                    </Field>
                  </div>
                </FormSection>

                <FormSection title={t.profile.lifestyleTitle}>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field label={t.fields.diet} htmlFor="diet" required>
                      <Select id="diet" value={payload.diet ?? ""} onChange={(event) => update("diet", (event.target.value || null) as InitialProfile["diet"])}>
                        <option value="">{isBn ? "নির্বাচন করুন" : "Select"}</option>
                        {DIETS.map((diet) => (
                          <option key={diet} value={diet}>{t.enums.diet[diet]}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label={t.fields.smoking} htmlFor="smoking" optionalLabel={t.common.optional}>
                      <Select id="smoking" value={payload.smoking ?? ""} onChange={(event) => update("smoking", (event.target.value || null) as InitialProfile["smoking"])}>
                        <option value="">{isBn ? "নির্বাচন করুন" : "Select"}</option>
                        {HABITS.map((habit) => (
                          <option key={habit} value={habit}>{t.enums.habit[habit]}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label={t.fields.drinking} htmlFor="drinking">
                      <Select id="drinking" value={payload.drinking} onChange={(event) => update("drinking", event.target.value as InitialProfile["drinking"])}>
                        {HABITS.map((habit) => (
                          <option key={habit} value={habit}>{t.enums.habit[habit]}</option>
                        ))}
                      </Select>
                    </Field>
                  </div>

                  <Field label={t.fields.interests} htmlFor="interestInput" required hint={t.onboarding.helpInterests}>
                    <div className="flex gap-2">
                      <Input
                        id="interestInput"
                        value={interestDraft}
                        onChange={(event) => setInterestDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === ",") {
                            event.preventDefault();
                            addInterests(interestDraft);
                          }
                        }}
                        placeholder={isBn ? "রান্না, ভ্রমণ, বই পড়া" : "Cooking, travel, reading"}
                      />
                      <Button type="button" variant="secondary" onClick={() => addInterests(interestDraft)}>
                        {isBn ? "যোগ করুন" : "Add"}
                      </Button>
                    </div>
                    {payload.interests.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {payload.interests.map((interest) => (
                          <button
                            key={interest}
                            type="button"
                            onClick={() => update("interests", payload.interests.filter((item) => item !== interest))}
                            className="inline-flex items-center gap-1.5 rounded-full border border-ink bg-mustard-soft px-3 py-1.5 text-xs font-semibold text-ink hover:border-sindoor"
                            aria-label={`${isBn ? "সরান" : "Remove"} ${interest}`}
                          >
                            {interest}
                            <span aria-hidden>×</span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </Field>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={t.fields.lifestyle} htmlFor="lifestyle" optionalLabel={t.common.optional}>
                      <Textarea id="lifestyle" rows={3} value={payload.lifestyle ?? ""} onChange={(event) => update("lifestyle", event.target.value)} maxLength={1000} />
                    </Field>
                    <Field label={t.fields.religiousPractices} htmlFor="religiousPractices" optionalLabel={t.common.optional}>
                      <Textarea id="religiousPractices" rows={3} value={payload.religiousPractices ?? ""} onChange={(event) => update("religiousPractices", event.target.value)} maxLength={1000} />
                    </Field>
                  </div>
                </FormSection>

                <FormSection
                  title={isBn ? "ঐচ্ছিক জ্যোতিষ ও প্রথাগত তথ্য" : "Optional Bengali Hindu horoscope details"}
                >
                  <p className="text-xs leading-relaxed text-muted">
                    {isBn
                      ? "এগুলো সম্পূর্ণ ঐচ্ছিক এবং ডিফল্টভাবে গোপন থাকে। চাইলে অন্যদের দেখাতে পারেন।"
                      : "Completely optional and private by default. You can choose whether to display them on your profile."}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label={isBn ? "গোত্র" : "Gotra"} htmlFor="gotra" optionalLabel={t.common.optional}>
                      <Input
                        id="gotra"
                        value={payload.gotra ?? ""}
                        onChange={(e) => update("gotra", e.target.value)}
                        placeholder={isBn ? "যেমন: কাশ্যপ, শাণ্ডিল্য" : "e.g. Kashyap, Sandilya"}
                        maxLength={60}
                      />
                    </Field>
                    <Field label={isBn ? "রাশি" : "Rashi"} htmlFor="rashi" optionalLabel={t.common.optional}>
                      <Input
                        id="rashi"
                        value={payload.rashi ?? ""}
                        onChange={(e) => update("rashi", e.target.value)}
                        placeholder={isBn ? "যেমন: বৃষ, কর্কট" : "e.g. Vrisha, Karkat"}
                        maxLength={60}
                      />
                    </Field>
                    <Field label={isBn ? "নক্ষত্র" : "Nakshatra"} htmlFor="nakshatra" optionalLabel={t.common.optional}>
                      <Input
                        id="nakshatra"
                        value={payload.nakshatra ?? ""}
                        onChange={(e) => update("nakshatra", e.target.value)}
                        placeholder={isBn ? "যেমন: রোহিণী" : "e.g. Rohini"}
                        maxLength={60}
                      />
                    </Field>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label={isBn ? "মাঙ্গলিক অবস্থা" : "Manglik status"} htmlFor="manglikStatus" optionalLabel={t.common.optional}>
                      <Select
                        id="manglikStatus"
                        value={payload.manglikStatus ?? ""}
                        onChange={(e) =>
                          update(
                            "manglikStatus",
                            (e.target.value || null) as import("@/lib/domain/constants").ManglikStatus | null,
                          )
                        }
                      >
                        <option value="">{isBn ? "বেছে নিন" : "Select"}</option>
                        <option value="non_manglik">{isBn ? "মাঙ্গলিক নন" : "Non-Manglik"}</option>
                        <option value="manglik">{isBn ? "মাঙ্গলিক" : "Manglik"}</option>
                        <option value="partial">{isBn ? "আংশিক মাঙ্গলিক" : "Partial / Anshik"}</option>
                        <option value="dont_know">{isBn ? "জানা নেই" : "Don't know"}</option>
                        <option value="prefer_not_to_say">{isBn ? "বলতে চাই না" : "Prefer not to say"}</option>
                      </Select>
                    </Field>
                    <Field label={isBn ? "জন্ম সময়" : "Birth time"} htmlFor="birthTime" optionalLabel={t.common.optional}>
                      <Input
                        id="birthTime"
                        value={payload.birthTime ?? ""}
                        onChange={(e) => update("birthTime", e.target.value)}
                        placeholder={isBn ? "যেমন: সকাল ৭:৩০" : "e.g. 07:30 AM"}
                        maxLength={40}
                      />
                    </Field>
                    <Field label={isBn ? "জন্মস্থান" : "Birth place"} htmlFor="birthPlace" optionalLabel={t.common.optional}>
                      <Input
                        id="birthPlace"
                        value={payload.birthPlace ?? ""}
                        onChange={(e) => update("birthPlace", e.target.value)}
                        placeholder={isBn ? "যেমন: কলকাতা" : "e.g. Kolkata"}
                        maxLength={80}
                      />
                    </Field>
                  </div>
                  <Checkbox
                    checked={Boolean(payload.horoscopeVisible)}
                    onChange={(e) => update("horoscopeVisible", e.target.checked)}
                    label={
                      isBn
                        ? "আমার প্রোফাইলে এই জ্যোতিষ তথ্যগুলো দেখান"
                        : "Show these horoscope details on my profile"
                    }
                  />
                </FormSection>
              </>
            ) : null}

            {step === "preferences" ? (
              <>
                <p className="rounded-xl border border-line bg-paper px-3.5 py-2.5 text-xs leading-relaxed text-muted">
                  {t.onboarding.helpPreferences}
                </p>
                <div className="grid gap-4 sm:grid-cols-4">
                  <Field label={t.fields.minAge} htmlFor="minAge" required>
                    <Input
                      id="minAge"
                      type="number"
                      min={21}
                      max={70}
                      value={payload.preferences.minAge}
                      onChange={(event) => updatePref("minAge", Number(event.target.value))}
                    />
                  </Field>
                  <Field label={t.fields.maxAge} htmlFor="maxAge" required>
                    <Input
                      id="maxAge"
                      type="number"
                      min={21}
                      max={70}
                      value={payload.preferences.maxAge}
                      onChange={(event) => updatePref("maxAge", Number(event.target.value))}
                    />
                  </Field>
                  <Field label={t.fields.minHeightCm} htmlFor="minHeightCm" optionalLabel={t.common.optional}>
                    <Input
                      id="minHeightCm"
                      type="number"
                      min={120}
                      max={220}
                      value={payload.preferences.minHeightCm ?? ""}
                      onChange={(event) => updatePref("minHeightCm", event.target.value ? Number(event.target.value) : null)}
                    />
                  </Field>
                  <Field label={t.fields.maxHeightCm} htmlFor="maxHeightCm" optionalLabel={t.common.optional}>
                    <Input
                      id="maxHeightCm"
                      type="number"
                      min={120}
                      max={220}
                      value={payload.preferences.maxHeightCm ?? ""}
                      onChange={(event) => updatePref("maxHeightCm", event.target.value ? Number(event.target.value) : null)}
                    />
                  </Field>
                </div>

                <FormSection title={t.fields.maritalStatuses}>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {MARITAL_STATUSES.map((status) => (
                      <Checkbox
                        key={status}
                        checked={payload.preferences.maritalStatuses.includes(status)}
                        onChange={(event) => {
                          const next = event.target.checked
                            ? [...payload.preferences.maritalStatuses, status]
                            : payload.preferences.maritalStatuses.filter((item) => item !== status);
                          updatePref("maritalStatuses", next.length > 0 ? next : [status]);
                        }}
                        label={t.enums.marital[status]}
                      />
                    ))}
                  </div>
                </FormSection>

                <FormSection title={t.fields.educationLevels}>
                  <div className="flex flex-wrap gap-2">
                    {EDUCATION_LEVELS.map((level) => {
                      const active = payload.preferences.educationLevels.includes(level);
                      return (
                        <button
                          key={level}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            updatePref(
                              "educationLevels",
                              active
                                ? payload.preferences.educationLevels.filter((item) => item !== level)
                                : [...payload.preferences.educationLevels, level],
                            )
                          }
                          className={cn(
                            "rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors",
                            active ? "border-ink bg-ink text-shankha" : "border-line-strong bg-shankha text-ink hover:border-ink",
                          )}
                        >
                          {t.enums.education[level]}
                        </button>
                      );
                    })}
                  </div>
                </FormSection>

                <FormSection title={t.fields.dietPreferences}>
                  <div className="flex flex-wrap gap-2">
                    {DIETS.map((diet) => {
                      const active = payload.preferences.dietPreferences.includes(diet);
                      return (
                        <button
                          key={diet}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            updatePref(
                              "dietPreferences",
                              active
                                ? payload.preferences.dietPreferences.filter((item) => item !== diet)
                                : [...payload.preferences.dietPreferences, diet],
                            )
                          }
                          className={cn(
                            "rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors",
                            active ? "border-ink bg-ink text-shankha" : "border-line-strong bg-shankha text-ink hover:border-ink",
                          )}
                        >
                          {t.enums.diet[diet]}
                        </button>
                      );
                    })}
                  </div>
                </FormSection>

                <Checkbox
                  checked={payload.preferences.settlementRequired}
                  onChange={(event) => updatePref("settlementRequired", event.target.checked)}
                  label={t.fields.settlementRequired}
                  description={isBn ? "কলকাতা বা আশেপাশে বসবাসের স্পষ্ট পরিকল্পনা আছে এমন প্রোফাইলই দেখানো হবে।" : "Only show profiles with a clear plan to settle in or around Kolkata."}
                />

                <AreaPicker
                  label={t.fields.preferredAreaIds}
                  groups={groupedLocations}
                  selected={payload.preferences.preferredAreaIds}
                  onChange={(ids) => updatePref("preferredAreaIds", ids)}
                  zoneNames={t.enums.zone}
                  selectedLabel={t.onboarding.selectedCount}
                  optional
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={isBn ? "পেশাগত পছন্দ" : "Preferred occupations"} htmlFor="occupations" optionalLabel={t.common.optional} hint={isBn ? "কমা দিয়ে আলাদা করুন" : "Separate with commas"}>
                    <Input
                      id="occupations"
                      value={payload.preferences.occupations.join(", ")}
                      onChange={(event) =>
                        updatePref(
                          "occupations",
                          event.target.value.split(",").map((item) => item.trimStart()).slice(0, 20),
                        )
                      }
                      placeholder={isBn ? "ইঞ্জিনিয়ার, ডাক্তার, শিক্ষক" : "Engineer, doctor, teacher"}
                    />
                  </Field>
                  <Field label={t.fields.communityPreferences} htmlFor="communityPreferences" optionalLabel={t.common.optional} hint={isBn ? "কমা দিয়ে আলাদা করুন" : "Separate with commas"}>
                    <Input
                      id="communityPreferences"
                      value={payload.preferences.communityPreferences.join(", ")}
                      onChange={(event) =>
                        updatePref(
                          "communityPreferences",
                          event.target.value.split(",").map((item) => item.trimStart()).slice(0, 20),
                        )
                      }
                    />
                  </Field>
                </div>
                <FormSection title={t.fields.castePreferences} description={t.fields.castePreferencesHint}>
                  <div className="flex flex-wrap gap-2">
                    {CASTE_PREFERENCES.map((value) => {
                      const checked = payload.preferences.castePreferences.includes(value);
                      return (
                        <Checkbox
                          key={value}
                          label={t.enums.castePref[value]}
                          checked={checked}
                          onChange={() =>
                            updatePref(
                              "castePreferences",
                              checked
                                ? payload.preferences.castePreferences.filter((item) => item !== value)
                                : [...payload.preferences.castePreferences, value],
                            )
                          }
                        />
                      );
                    })}
                  </div>
                </FormSection>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t.fields.familyExpectations} htmlFor="familyExpectations" optionalLabel={t.common.optional}>
                    <Textarea id="familyExpectations" rows={3} value={payload.preferences.familyExpectations} onChange={(event) => updatePref("familyExpectations", event.target.value)} maxLength={800} />
                  </Field>
                  <Field label={t.fields.otherExpectations} htmlFor="otherExpectations" optionalLabel={t.common.optional}>
                    <Textarea id="otherExpectations" rows={3} value={payload.preferences.otherExpectations} onChange={(event) => updatePref("otherExpectations", event.target.value)} maxLength={800} />
                  </Field>
                </div>
              </>
            ) : null}

            {step === "review" ? (
              <>
                <div className="rounded-2xl border border-line bg-paper/60 p-4 text-sm leading-relaxed text-muted">
                  <span className="font-semibold text-ink">{t.onboarding.reviewTitle}.</span>{" "}
                  {t.onboarding.reviewPrivateNote}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <ReviewBlock title={t.onboarding.stepBasic}>
                    <ReviewRow label={t.fields.displayName} value={payload.displayName || "—"} />
                    <ReviewRow label={t.fields.gender} value={t.enums.gender[payload.gender]} />
                    <ReviewRow label={isBn ? "বয়স" : "Age"} value={payload.dateOfBirth ? `${calculateAge(payload.dateOfBirth)} ${t.common.years}` : "—"} />
                    <ReviewRow label={t.fields.maritalStatus} value={t.enums.marital[payload.maritalStatus]} />
                    <ReviewRow label={t.fields.heightCm} value={payload.heightCm ? `${payload.heightCm} cm` : "—"} />
                  </ReviewBlock>
                  <ReviewBlock title={t.onboarding.stepKolkata}>
                    <ReviewRow
                      label={isBn ? "বর্তমান ঠিকানা" : "Current residence"}
                      value={
                        payload.livesInKolkata
                          ? locLabel(payload.currentLocalityId ?? "") || payload.currentCity || "—"
                          : [payload.currentNeighbourhood, payload.currentCity, payload.currentState, payload.currentCountry]
                              .filter(Boolean)
                              .join(", ") || "—"
                      }
                    />
                    {payload.hometownCity ? (
                      <ReviewRow
                        label={isBn ? "হোমটাউন" : "Hometown"}
                        value={[payload.hometownCity, payload.hometownState, payload.hometownCountry].filter(Boolean).join(", ")}
                      />
                    ) : null}
                    <ReviewRow label={t.profile.wantsKolkata} value={payload.willingToSettleInKolkata ? t.common.yes : t.common.no} />
                    <ReviewRow label={t.fields.settlementTimeline} value={t.enums.timeline[payload.settlementTimeline]} />
                    <div className="pt-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{t.fields.settlementAreas}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {payload.settlementAreaIds.map((id) => (
                          <Badge key={id} tone="neutral">{locLabel(id)}</Badge>
                        ))}
                      </div>
                    </div>
                  </ReviewBlock>
                  <ReviewBlock title={t.onboarding.stepCareer}>
                    <ReviewRow label={t.fields.qualification} value={payload.qualification ? t.enums.education[payload.qualification] : "—"} />
                    <ReviewRow label={t.fields.occupation} value={payload.occupation || "—"} />
                    <ReviewRow label={t.fields.employer} value={payload.employer || "—"} />
                    <ReviewRow label={t.fields.employmentType} value={payload.employmentType ? t.enums.employment[payload.employmentType] : "—"} />
                  </ReviewBlock>
                  <ReviewBlock title={t.onboarding.stepFamily}>
                    <ReviewRow label={t.fields.familyType} value={payload.familyType ? t.enums.familyType[payload.familyType] : "—"} />
                    <ReviewRow label={t.fields.diet} value={payload.diet ? t.enums.diet[payload.diet] : "—"} />
                    <div className="pt-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{t.fields.interests}</p>
                      <p className="mt-1 text-sm text-ink">{payload.interests.join(", ") || "—"}</p>
                    </div>
                  </ReviewBlock>
                  <ReviewBlock title={t.onboarding.stepPreferences} className="sm:col-span-2">
                    <ReviewRow label={isBn ? "পছন্দের বয়স" : "Preferred age"} value={`${payload.preferences.minAge}–${payload.preferences.maxAge} ${t.common.years}`} />
                    <ReviewRow label={t.fields.maritalStatuses} value={payload.preferences.maritalStatuses.map((item) => t.enums.marital[item]).join(", ")} />
                    <ReviewRow label={t.fields.preferredAreaIds} value={payload.preferences.preferredAreaIds.map(locLabel).join(", ") || "—"} />
                  </ReviewBlock>
                </div>

                <div className="rounded-2xl border border-line bg-shankha p-4">
                  <p className="text-xs leading-relaxed text-muted">{t.onboarding.helpPhoto}</p>
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-mustard-soft/30 p-4 text-sm leading-relaxed text-ink">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(event) => setConsent(event.target.checked)}
                    className="mt-1 size-4 shrink-0 accent-[#080808]"
                  />
                  <span>{t.onboarding.consentLabel}</span>
                </label>
              </>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-line bg-paper/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div className="flex items-center gap-2">
              {stepIndex > 0 ? (
                <Button type="button" variant="ghost" onClick={goBack} disabled={saving !== null}>
                  <ArrowLeft aria-hidden />
                  {t.common.back}
                </Button>
              ) : null}
              <Button type="button" variant="outline" onClick={() => persist("draft")} disabled={saving !== null}>
                {saving === "draft" ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
                {saving === "draft" ? t.common.saving : t.onboarding.saveDraft}
              </Button>
            </div>
            <div className="flex items-center justify-end gap-2">
              {step !== "review" ? (
                <Button type="button" onClick={goNext} disabled={saving !== null}>
                  {t.common.next}
                  <ArrowRight aria-hidden />
                </Button>
              ) : (
                <Button type="button" onClick={() => persist("submit")} disabled={saving !== null || !consent}>
                  {saving === "submit" ? <Loader2 className="animate-spin" aria-hidden /> : <CheckCircle2 aria-hidden />}
                  {saving === "submit" ? t.onboarding.publishing : t.onboarding.publish}
                </Button>
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

function ReviewBlock({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-2xl border border-line bg-shankha p-4", className)}>
      <p className="font-editorial text-base font-bold text-ink">{title}</p>
      <div className="mt-2.5 space-y-1.5">{children}</div>
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-sm">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="text-right font-medium text-ink">{value}</span>
    </div>
  );
}

export function AreaPicker({
  label,
  hint,
  groups,
  selected,
  onChange,
  zoneNames,
  selectedLabel,
  optional,
}: {
  label: string;
  hint?: string;
  groups: { zone: KolkataZone; items: { id: string; name: string; nameBn: string; zone: string; label: string }[] }[];
  selected: string[];
  onChange: (ids: string[]) => void;
  zoneNames: Record<KolkataZone, string>;
  selectedLabel: string;
  optional?: boolean;
}) {
  const { t, locale } = useI18n();
  const isBn = locale === "bn";
  const [zone, setZone] = useState<KolkataZone | "all">("all");
  const [query, setQuery] = useState("");
  const visible = groups
    .filter((group) => zone === "all" || group.zone === zone)
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        const q = query.trim().toLowerCase();
        return !q || item.label.toLowerCase().includes(q) || item.name.toLowerCase().includes(q);
      }),
    }))
    .filter((group) => group.items.length > 0);

  const toggle = (id: string) => {
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold text-ink">
          {label}
          {!optional ? <span className="ml-1 text-sindoor">*</span> : <span className="ml-2 text-xs font-normal text-muted">{t.common.optional}</span>}
        </span>
        <span className="text-xs font-semibold text-ink">{interpolate(selectedLabel, { count: selected.length })}</span>
      </div>
      {hint ? <p className="text-xs leading-relaxed text-muted">{hint}</p> : null}
      <div className="grid gap-2 sm:grid-cols-[1fr_0.8fr]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={isBn ? "এলাকা খুঁজুন…" : "Search localities…"}
            className="pl-9"
            aria-label={isBn ? "এলাকা খুঁজুন" : "Search localities"}
          />
        </div>
        <Select
          value={zone}
          onChange={(event) => setZone(event.target.value as KolkataZone | "all")}
          aria-label={t.search.zone}
        >
          <option value="all">{t.search.anyZone}</option>
          {KOLKATA_ZONES.map((item) => (
            <option key={item} value={item}>{zoneNames[item]}</option>
          ))}
        </Select>
      </div>
      <div className="max-h-72 space-y-4 overflow-y-auto rounded-2xl border border-line bg-paper/40 p-3.5">
        {visible.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted">{t.search.noResultsBody}</p>
        ) : (
          visible.map((group) => (
            <div key={group.zone}>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted">{zoneNames[group.zone]}</p>
              <div className="flex flex-wrap gap-2">
                {group.items.map((item) => {
                  const active = selected.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggle(item.id)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                        active
                          ? "border-ink bg-mustard text-ink"
                          : "border-line-strong bg-shankha text-ink hover:border-ink",
                      )}
                    >
                      {active ? <Check className="mr-1 inline size-3" strokeWidth={3} aria-hidden /> : null}
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
