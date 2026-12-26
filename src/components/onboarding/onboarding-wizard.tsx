"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, RadioCard, Select, Textarea } from "@/components/ui/form";
import { useI18n } from "@/lib/i18n/client";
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
  MANGLIK_STATUSES,
  MARITAL_STATUSES,
  NAKSHATRAS,
  RASHIS,
} from "@/lib/domain/constants";
import { LocationDetector } from "@/components/app/location-detector";
import { WorldPlaceSelector } from "@/components/app/world-place-selector";
import { MobileVerificationStep } from "@/components/app/mobile-verification-step";
import { cn } from "@/lib/utils";

type LocationOption = { id: string; name: string; nameBn: string; zone: string };
type InitialPreferences = {
  minAge: number; maxAge: number; minHeightCm: number | null; maxHeightCm: number | null;
  maritalStatuses: import("@/lib/domain/constants").MaritalStatus[];
  educationLevels: import("@/lib/domain/constants").EducationLevel[];
  occupations: string[]; preferredAreaIds: string[]; strictPreferences: boolean;
  settlementRequired: boolean; dietPreferences: import("@/lib/domain/constants").Diet[];
  castePreferences: string[]; familyExpectations: string; otherExpectations: string;
};

type InitialProfile = {
  displayName: string; fullName: string; dateOfBirth: string;
  gender: import("@/lib/domain/constants").Gender; heightCm: number | null;
  maritalStatus: import("@/lib/domain/constants").MaritalStatus;
  community: string; caste: string | null; about: string;
  livesInKolkata: boolean; currentLocalityId: string; currentCity: string;
  currentState: string | null; currentCountry: string; currentDistrict: string | null;
  currentNeighbourhood: string | null; currentPostalCode: string | null; locationConfirmed: boolean;
  hometownCity: string; hometownState: string; hometownCountry: string;
  willingToSettleInKolkata: boolean; settlementIntention: import("@/lib/domain/constants").SettlementIntention;
  settlementTimeline: import("@/lib/domain/constants").SettlementTimeline; settlementAreaIds: string[];
  workLocation: string; openToRelocateWithinKolkata: boolean;
  qualification: import("@/lib/domain/constants").EducationLevel | null;
  institution: string; occupation: string; employer: string;
  employmentType: import("@/lib/domain/constants").EmploymentType | null;
  incomeRange: import("@/lib/domain/constants").IncomeRange | null;
  familyType: import("@/lib/domain/constants").FamilyType | null;
  familyIntro: string; familyMembersCount: number | null; fatherOccupation: string; motherOccupation: string;
  siblings: string; familyLocation: string; diet: import("@/lib/domain/constants").Diet | null;
  smoking: import("@/lib/domain/constants").Habit | null; drinking: import("@/lib/domain/constants").Habit | null | undefined;
  interests: string[]; lifestyle: string; religiousPractices: string; gotra: string; rashi: string;
  nakshatra: string; manglikStatus: import("@/lib/domain/constants").ManglikStatus | null;
  birthTime: string; birthPlace: string; horoscopeVisible: boolean; preferences: InitialPreferences;
};

const SCREENS = [
  { key: "name", section: 1, sectionEn: "About you", sectionBn: "আপনার সম্পর্কে" },
  { key: "basic", section: 1, sectionEn: "About you", sectionBn: "আপনার সম্পর্কে" },
  { key: "marital", section: 1, sectionEn: "About you", sectionBn: "আপনার সম্পর্কে" },
  { key: "location", section: 2, sectionEn: "Your location & Kolkata plans", sectionBn: "আপনার অবস্থান ও কলকাতার পরিকল্পনা" },
  { key: "settlement", section: 2, sectionEn: "Your location & Kolkata plans", sectionBn: "আপনার অবস্থান ও কলকাতার পরিকল্পনা" },
  { key: "education", section: 3, sectionEn: "Education & career", sectionBn: "শিক্ষা ও কর্মজীবন" },
  { key: "profession", section: 3, sectionEn: "Education & career", sectionBn: "শিক্ষা ও কর্মজীবন" },
  { key: "family_bg", section: 4, sectionEn: "Your family", sectionBn: "আপনার পরিবার" },
  { key: "family_members", section: 4, sectionEn: "Your family", sectionBn: "আপনার পরিবার" },
  { key: "lifestyle", section: 5, sectionEn: "Lifestyle & interests", sectionBn: "জীবনযাপন ও আগ্রহ" },
  { key: "interests", section: 5, sectionEn: "Lifestyle & interests", sectionBn: "জীবনযাপন ও আগ্রহ" },
  { key: "about", section: 6, sectionEn: "A little more about you", sectionBn: "আপনার সম্পর্কে আরও কিছু" },
  { key: "traditional", section: 6, sectionEn: "A little more about you", sectionBn: "আপনার সম্পর্কে আরও কিছু" },
  { key: "pref_basic", section: 7, sectionEn: "Your partner preferences", sectionBn: "জীবনসঙ্গীর পছন্দ" },
  { key: "pref_career", section: 7, sectionEn: "Your partner preferences", sectionBn: "জীবনসঙ্গীর পছন্দ" },
  { key: "pref_lifestyle", section: 7, sectionEn: "Your partner preferences", sectionBn: "জীবনসঙ্গীর পছন্দ" },
  { key: "discovery", section: 8, sectionEn: "Your discovery preferences", sectionBn: "আপনার ডিসকভারি পছন্দ" },
  { key: "photos", section: 9, sectionEn: "Photos & submission", sectionBn: "ছবি ও জমা দেওয়া" },
  { key: "review", section: 9, sectionEn: "Photos & submission", sectionBn: "ছবি ও জমা দেওয়া" },
  { key: "verify", section: 10, sectionEn: "Mobile verification", sectionBn: "মোবাইল যাচাইকরণ" },
] as const;
type ScreenKey = (typeof SCREENS)[number]["key"];

const MIN_HEIGHT_INCHES = 54; const MAX_HEIGHT_INCHES = 84;
function cmToTotalInches(cm: number | null | undefined, fallback = 65): number {
  if (!cm || cm <= 0) return fallback;
  const inches = Math.round(cm / 2.54);
  return Math.max(MIN_HEIGHT_INCHES, Math.min(MAX_HEIGHT_INCHES, inches));
}
function formatInches(inches: number, isBn: boolean): string {
  const ft = Math.floor(inches / 12); const inc = inches % 12; const cm = feetInchesToCm(ft, inc);
  return isBn ? `${ft} ফুট ${inc} ইঞ্চি (${cm} সেমি)` : `${ft}'${inc}" (${cm} cm)`;
}

function emptyPayload(): InitialProfile {
  return {
    displayName: "", fullName: "", dateOfBirth: "", gender: "female", heightCm: 165,
    maritalStatus: "never_married", community: "Bengali Hindu", caste: null, about: "",
    livesInKolkata: false, currentLocalityId: "", currentCity: "", currentState: "West Bengal",
    currentCountry: "India", currentDistrict: null, currentNeighbourhood: null, currentPostalCode: null, locationConfirmed: false,
    hometownCity: "", hometownState: "", hometownCountry: "India", willingToSettleInKolkata: true,
    settlementIntention: "yes_definitely", settlementTimeline: "after_marriage", settlementAreaIds: [],
    workLocation: "", openToRelocateWithinKolkata: true, qualification: null, institution: "", occupation: "",
    employer: "", employmentType: null, incomeRange: null, familyType: null, familyIntro: "", familyMembersCount: null,
    fatherOccupation: "", motherOccupation: "", siblings: "", familyLocation: "", diet: null, smoking: null,
    drinking: undefined as InitialProfile["drinking"], interests: [], lifestyle: "", religiousPractices: "",
    gotra: "", rashi: "", nakshatra: "", manglikStatus: null, birthTime: "", birthPlace: "", horoscopeVisible: false,
    preferences: { minAge: 24, maxAge: 34, minHeightCm: 155, maxHeightCm: 185, maritalStatuses: ["never_married"], educationLevels: [], occupations: [], preferredAreaIds: [], strictPreferences: false, settlementRequired: true, dietPreferences: [], castePreferences: ["any"], familyExpectations: "", otherExpectations: "" },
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
      castePreferences: initial.preferences.castePreferences?.length > 0 ? initial.preferences.castePreferences : ["any"],
    },
  };
}

function LocalityMultiPicker({ locations, selected, onChange, locale, disabled }: { locations: {id:string;label:string;zone:string}[]; selected: string[]; onChange:(ids:string[])=>void; locale:string; disabled?: boolean; }) {
  const isBn = locale === 'bn';
  const [q, setQ] = useState('');
  const zones = useMemo(() => {
    const map = new Map<string, { id: string; label: string }[]>();
    for (const l of locations) { if (q && !l.label.toLowerCase().includes(q.toLowerCase())) continue; const arr = map.get(l.zone) ?? []; arr.push({ id: l.id, label: l.label }); map.set(l.zone, arr); }
    return Array.from(map.entries());
  }, [locations, q]);
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x: string) => x !== id) : [...selected, id]);
  return (
    <div className={cn('space-y-3', disabled && 'opacity-60 pointer-events-none')}>
      <Input placeholder={isBn ? 'এলাকা খুঁজুন...' : 'Search areas...'} value={q} onChange={(e)=>setQ(e.target.value)} />
      <div className="max-h-72 overflow-auto rounded-xl border border-black/10 bg-white p-3 space-y-3">
        {zones.map(([zone, items]) => (
          <div key={zone}>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{zone}</p>
            <div className="flex flex-wrap gap-2">
              {items.map((it) => {
                const on = selected.includes(it.id);
                return <button type="button" key={it.id} onClick={()=>toggle(it.id)} className={cn('rounded-full border px-3 py-1.5 text-sm transition-colors', on ? 'border-ink/30 bg-mustard/15 text-ink font-medium' : 'border-black/10 bg-white text-ink/80 hover:bg-black/[0.02]')}>{it.label}</button>;
              })}
            </div>
          </div>
        ))}
        {zones.length === 0 ? <p className="text-sm text-muted py-2">{isBn ? 'কোনো এলাকা পাওয়া যায়নি।' : 'No areas found.'}</p> : null}
      </div>
      {selected.length > 0 ? <p className="text-xs text-muted">{isBn ? (selected.length + 'টি এলাকা নির্বাচিত') : (selected.length + ' area(s) selected')}</p> : null}
    </div>
  );
}
export function OnboardingWizard({
  locations, initial, profileId, isResume, rejectionReason, embedded = false, afterSaveHref = "/home", phone = null, phoneVerified = false,
}: {
  locations: LocationOption[]; initial: InitialProfile | null; profileId: string | null; isResume: boolean;
  rejectionReason: string | null; embedded?: boolean; afterSaveHref?: string; phone?: string | null; phoneVerified?: boolean;
}) {
  const { locale } = useI18n();
  const router = useRouter();
  const isBn = locale === "bn";
  const storageKey = `shubhoshutro:onboarding:${profileId ?? "new"}:${embedded ? "edit" : "onboard"}`;
  const screens = SCREENS;
  const [hydrated, setHydrated] = useState(false);
  const [payload, setPayload] = useState<InitialProfile>(() => sanitizeInitial(initial));
  const [stepIndex, setStepIndex] = useState(0);
  const [adiBariSame, setAdiBariSame] = useState<boolean>(() => {
    if (!initial) return false;
    return Boolean(initial.currentCity && initial.hometownCity && initial.currentCity.toLowerCase() === initial.hometownCity.toLowerCase() && initial.currentCountry.toLowerCase() === initial.hometownCountry.toLowerCase());
  });
  const [saving, setSaving] = useState<"draft" | "submit" | null>(null);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [interestDraft, setInterestDraft] = useState("");
  const [siblingHas, setSiblingHas] = useState<"yes" | "no" | null>(() => {
    const s = (initial?.siblings ?? "").trim().toLowerCase();
    if (!s) return null;
    if (s === "no" || s === "none" || s === "না") return "no";
    return "yes";
  });
  const [siblingCount, setSiblingCount] = useState<string>("");
  const [siblingDetails, setSiblingDetails] = useState<string>(() => initial?.siblings ?? "");
  const [openToAnyKolkata, setOpenToAnyKolkata] = useState<boolean>(() => (initial?.settlementAreaIds?.length ?? 0) === 0 ? false : false);

  useEffect(() => { Promise.resolve().then(() => {
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as any;
        if (parsed.payload) setPayload(parsed.payload);
        if (typeof parsed.stepIndex === "number" && parsed.stepIndex >= 0 && parsed.stepIndex < screens.length) setStepIndex(parsed.stepIndex);
        if (typeof parsed.adiBariSame === "boolean") setAdiBariSame(parsed.adiBariSame);
        if (typeof parsed.consent === "boolean") setConsent(parsed.consent);
        if (parsed.siblingHas !== undefined) setSiblingHas(parsed.siblingHas);
        if (typeof parsed.siblingCount === "string") setSiblingCount(parsed.siblingCount);
        if (typeof parsed.siblingDetails === "string") setSiblingDetails(parsed.siblingDetails);
        if (typeof parsed.openToAnyKolkata === "boolean") setOpenToAnyKolkata(parsed.openToAnyKolkata);
      }
    } catch {}
    finally { setHydrated(true); }
  }); }, [storageKey, screens.length]);

  useEffect(() => { if (!hydrated) return; try { window.sessionStorage.setItem(storageKey, JSON.stringify({ stepIndex, payload, adiBariSame, consent, siblingHas, siblingCount, siblingDetails, openToAnyKolkata })); } catch {} }, [hydrated, storageKey, stepIndex, payload, adiBariSame, consent, siblingHas, siblingCount, siblingDetails, openToAnyKolkata]);

  const step = screens[stepIndex] ?? screens[0];
  const activeLocations = useMemo(() => locations.map((l) => ({ ...l, label: isBn ? l.nameBn : l.name })), [locations, isBn]);
  const locLabel = (id: string) => activeLocations.find((l) => l.id === id)?.label ?? "";
  const t = (bn: string, en: string) => (isBn ? bn : en);

  const update = <K extends keyof InitialProfile>(key: K, value: InitialProfile[K]) => {
    setPayload((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => { if (!prev[key as string]) return prev; const next = { ...prev }; delete next[key as string]; return next; });
  };
  const updatePref = <K extends keyof InitialPreferences>(key: K, value: InitialPreferences[K]) => {
    setPayload((prev) => ({ ...prev, preferences: { ...prev.preferences, [key]: value } }));
  };

  const dobAge = payload.dateOfBirth ? calculateAge(payload.dateOfBirth) : null;
  const requiredMinAge = minLegalAge(payload.gender);
  const ageTooYoung = dobAge !== null && dobAge < requiredMinAge;

  const syncSiblings = (has: "yes" | "no" | null, count: string, details: string) => {
    if (has === "no") { update("siblings", "No"); return; }
    if (has === "yes") {
      const parts = [] as string[];
      if (count.trim()) parts.push(isBn ? `${count.trim()} জন` : `${count.trim()} sibling(s)`);
      if (details.trim()) parts.push(details.trim());
      update("siblings", parts.join(" - ") || "Yes");
    }
  };
  const setErr = (key: string, msg: string) => setErrors((p) => ({ ...p, [key]: msg }));
  const clearErr = (key: string) => setErrors((p) => { if (!p[key]) return p; const n = { ...p }; delete n[key]; return n; });

  const validateScreen = (key: ScreenKey): boolean => {
    const e: Record<string, string> = {};
    if (key === "name") {
      if (payload.displayName.trim().length < 2) e.displayName = t("আপনার প্রদর্শিত নাম লিখুন।", "Please enter your display name.");
      if (payload.fullName.trim().length < 2) e.fullName = t("আপনার পুরো নাম লিখুন।", "Please enter your full name.");
    }
    if (key === "basic") {
      if (!payload.dateOfBirth || ageTooYoung || (dobAge !== null && dobAge > 80)) e.dateOfBirth = payload.gender === "male" ? t("পাত্রের বয়স অন্তত ২১ বছর হতে হবে।", "Men must be at least 21 years old.") : t("পাত্রীর বয়স অন্তত ১৮ বছর হতে হবে।", "Women must be at least 18 years old.");
      if (!payload.heightCm) e.heightCm = t("উচ্চতা নির্বাচন করুন।", "Please select your height.");
    }
    if (key === "marital") {
      if (!payload.maritalStatus) e.maritalStatus = t("বৈবাহিক অবস্থা নির্বাচন করুন।", "Please select your marital status.");
    }
    if (key === "location") {
      if (!payload.currentCountry || !payload.currentCity) e.currentCity = t("আপনার বর্তমান দেশ ও শহর বেছে নিন।", "Please select your current country and city.");
      const hometownCity = adiBariSame ? payload.currentCity : payload.hometownCity;
      if (!hometownCity) e.hometownCity = t("আপনার আদি বাড়ির শহর বেছে নিন।", "Please select your hometown city.");
    }
    if (key === "settlement") {
      const hasAny = openToAnyKolkata || payload.settlementAreaIds.length > 0;
      if (!hasAny) e.settlementAreaIds = t("অন্তত একটি এলাকা বেছে নিন, অথবা 'যেকোনো এলাকা' নির্বাচন করুন।", "Select at least one area, or choose open to anywhere in Greater Kolkata.");
    }
    if (key === "education") {
      if (!payload.qualification) e.qualification = t("সর্বোচ্চ শিক্ষাগত যোগ্যতা বেছে নিন।", "Please select your highest qualification.");
      if (!payload.institution.trim()) e.institution = t("কলেজ/বিশ্ববিদ্যালয়ের নাম লিখুন।", "Please enter your college/university.");
    }
    if (key === "profession") {
      if (!payload.occupation.trim()) e.occupation = t("আপনার পেশা লিখুন।", "Please enter your occupation.");
      if (!payload.employmentType) e.employmentType = t("কর্মসংস্থানের ধরন বেছে নিন।", "Please select employment type.");
      if (!payload.incomeRange) e.incomeRange = t("বার্ষিক আয়ের পরিসর বেছে নিন।", "Please select annual income range.");
    }
    if (key === "family_bg") {
      if (!payload.familyType) e.familyType = t("পরিবারের ধরন বেছে নিন।", "Please select family type.");
      if (!payload.familyMembersCount || payload.familyMembersCount < 1) e.familyMembersCount = t("পরিবারের মোট সদস্য সংখ্যা দিন (১-২০)।", "Enter total family members (1-20).");
      if (payload.familyIntro.trim().length < 20) e.familyIntro = t("পরিবার সম্পর্কে অন্তত ২০ অক্ষর লিখুন।", "Write at least 20 characters about your family.");
    }
    if (key === "family_members") {
      if (!siblingHas) e.siblings = t("ভাইবোন আছে কি না নির্বাচন করুন।", "Please select whether you have siblings.");
      if (siblingHas === "yes" && !siblingDetails.trim() && !siblingCount.trim()) e.siblingDetails = t("ভাইবোনের সংখ্যা বা বিবরণ দিন।", "Please add sibling count or details.");
    }
    if (key === "lifestyle") {
      if (!payload.diet) e.diet = t("খাদ্যাভ্যাস বেছে নিন।", "Please select your food preference.");
      if (!payload.smoking) e.smoking = t("ধূমপান সম্পর্কে নির্বাচন করুন।", "Please select smoking preference.");
      if (!payload.drinking) e.drinking = t("মদ্যপান সম্পর্কে নির্বাচন করুন।", "Please select drinking preference.");
    }
    if (key === "interests") {
      if (payload.interests.length === 0) e.interests = t("অন্তত একটি আগ্রহ বেছে নিন।", "Please select at least one interest.");
    }
    if (key === "about") {
      if (payload.about.trim().length < 40) e.about = t("নিজের সম্পর্কে অন্তত ৪০ অক্ষর লিখুন।", "Please write at least 40 characters about yourself.");
    }
    if (key === "traditional") {
      // optional section per spec ("if you'd like to share")
    }
    if (key === "pref_basic") {
      if (payload.preferences.minAge > payload.preferences.maxAge) e.prefAge = t("সর্বনিম্ন বয়স সর্বোচ্চের বেশি হতে পারে না।", "Minimum age cannot exceed maximum age.");
      if (payload.preferences.maritalStatuses.length === 0) e.prefMarital = t("অন্তত একটি বৈবাহিক অবস্থা বেছে নিন।", "Select at least one marital status.");
    }
    if (key === "pref_career") {
      if (payload.preferences.educationLevels.length === 0) e.prefEducation = t("অন্তত একটি শিক্ষাগত যোগ্যতা বেছে নিন।", "Select at least one education level.");
    }
    if (key === "pref_lifestyle") {
      if (payload.preferences.dietPreferences.length === 0) e.prefDiet = t("অন্তত একটি খাদ্যাভ্যাস বেছে নিন।", "Select at least one diet preference.");
    }
    if (key === "discovery") {
      // settlementRequired is always boolean; we enforce explicit choice via UI state
    }
    if (key === "photos") {
      // photos managed on /profile/photos; do not hard-block navigation, but warn? spec says add photos; keep soft.
    }
    if (key === "review") {
      if (!consent) e.consent = t("এগিয়ে যেতে সম্মতি দিন।", "Please confirm the consent to continue.");
    }
    setErrors(e);
    if (Object.keys(e).length > 0) {
      const first = Object.keys(e)[0];
      requestAnimationFrame(() => {
        const el = document.getElementById(first) || document.querySelector(`[name="${first}"]`);
        if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); (el as HTMLElement).focus?.(); }
        else window.scrollTo({ top: 0, behavior: "smooth" });
      });
      return false;
    }
    return true;
  };
  const toActionPayload = (): ProfilePayload => {
    const siblingsValue = siblingHas === "no"
      ? "No"
      : (() => {
          const parts: string[] = [];
          if (siblingCount.trim()) parts.push(isBn ? `${siblingCount.trim()} জন` : `${siblingCount.trim()} sibling(s)`);
          if (siblingDetails.trim()) parts.push(siblingDetails.trim());
          return parts.join(" - ") || payload.siblings || "Yes";
        })();
    const settlementAreaIds = openToAnyKolkata
      ? (payload.settlementAreaIds.length > 0 ? payload.settlementAreaIds : ["__anywhere_greater_kolkata__"])
      : payload.settlementAreaIds;
    return {
      ...payload,
      drinking: (payload.drinking ?? undefined) as ProfilePayload["drinking"],
      caste: (payload.caste || null) as ProfilePayload["caste"],
      community: payload.community || null,
      familyLocation: payload.familyLocation || null,
      settlementIntention: "yes_definitely",
      willingToSettleInKolkata: true,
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
      siblings: siblingsValue,
      familyMembersCount: payload.familyMembersCount ?? null,
      gotra: payload.gotra || null,
      rashi: payload.rashi || null,
      nakshatra: payload.nakshatra || null,
      manglikStatus: payload.manglikStatus || null,
      birthTime: payload.birthTime || null,
      birthPlace: payload.birthPlace || null,
      horoscopeVisible: Boolean(payload.gotra || payload.rashi || payload.nakshatra || payload.manglikStatus || payload.birthTime.trim() || payload.birthPlace.trim()) && payload.horoscopeVisible,
      settlementAreaIds,
      preferences: {
        ...payload.preferences,
        castePreferences: payload.preferences.castePreferences ?? ["any"],
      },
    };
  };

  const saveDraft = async (silent = false) => {
    setSaving("draft");
    const result = await saveProfileAction(toActionPayload(), { submit: false, profileId: profileId ?? undefined });
    setSaving(null);
    if (!result?.ok) { if (!silent) toast.error(t("সংরক্ষণ করা যায়নি।", "Could not save.")); return false; }
    if (!silent) toast.success(t("খসড়া সংরক্ষণ হয়েছে।", "Draft saved."));
    return true;
  };

  const submitProfile = async () => {
    setSaving("submit");
    const result = await saveProfileAction(toActionPayload(), { submit: true, profileId: profileId ?? undefined });
    setSaving(null);
    if (!result?.ok) {
      const code = result?.code;
      if (code === "incomplete") toast.error(t("কিছু বাধ্যতামূলক তথ্য বাকি আছে।", "Some required details are missing."));
      else toast.error(t("জমা দেওয়া যায়নি। আবার চেষ্টা করুন।", "Could not submit. Please try again."));
      return false;
    }
    try { window.sessionStorage.removeItem(storageKey); } catch {}
    toast.success(t("প্রোফাইল পর্যালোচনার জন্য জমা দেওয়া হয়েছে।", "Profile submitted for review."));
    router.push(afterSaveHref);
    router.refresh();
    return true;
  };

  const goNext = async () => {
    if (!validateScreen(step.key)) return;
    // Option B: review -> verify (if not verified) or submit (if verified)
    if (step.key === "review") {
      // save draft first to persist
      setSaving("draft");
      const draft = await saveProfileAction(toActionPayload(), { submit: false, profileId: profileId ?? undefined });
      setSaving(null);
      if (!draft?.ok) { toast.error(t("সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।", "Could not save. Please try again.")); return; }
      if (phoneVerified) {
        await submitProfile();
        return;
      }
      setStepIndex(screens.findIndex((s) => s.key === "verify"));
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (step.key === "verify") return; // handled by MobileVerificationStep
    const next = Math.min(stepIndex + 1, screens.length - 1);
    setStepIndex(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goBack = () => {
    if (stepIndex === 0) return;
    setStepIndex((i) => Math.max(0, i - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const current = step;
  const sectionName = isBn ? current.sectionBn : current.sectionEn;
  const totalScreens = screens.length;
  const progressPct = ((stepIndex + 1) / totalScreens) * 100;
  const isVerify = current.key === "verify";
  const isReview = current.key === "review";

  const interestsOptions = ["Travel","Music","Movies","Reading","Cooking","Fitness","Photography","Art & Design","Cricket","Football","Badminton","Dance","Gardening","Technology","Food","Fashion","Spirituality","Volunteering","Yoga","Writing","Trekking","Pets"];
  const interestsOptionsBn: Record<string,string> = {"Travel":"ভ্রমণ","Music":"সঙ্গীত","Movies":"সিনেমা","Reading":"বই পড়া","Cooking":"রান্না","Fitness":"ফিটনেস","Photography":"ফটোগ্রাফি","Art & Design":"শিল্প ও ডিজাইন","Cricket":"ক্রিকেট","Football":"ফুটবল","Badminton":"ব্যাডমিন্টন","Dance":"নাচ","Gardening":"বাগান করা","Technology":"প্রযুক্তি","Food":"খাবার","Fashion":"ফ্যাশন","Spirituality":"আধ্যাত্মিকতা","Volunteering":"স্বেচ্ছাসেবা","Yoga":"যোগব্যায়াম","Writing":"লেখালেখি","Trekking":"ট্রেকিং","Pets":"পোষা প্রাণী"};

  const heightInches = cmToTotalInches(payload.heightCm, 65);

  return (
    <div className={cn("min-h-dvh bg-mustard", embedded && "min-h-0 bg-transparent")}> 
      <header className={cn("sticky top-0 z-30 bg-mustard/95 pt-[env(safe-area-inset-top)] backdrop-blur-md border-b border-black/[0.06]", embedded && "rounded-t-2xl")}>
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4 sm:px-6">
          <button type="button" onClick={goBack} className="-ml-2 inline-flex size-11 items-center justify-center rounded-full text-ink transition hover:bg-black/[0.04]" aria-label={t("ফিরে যান", "Back")} disabled={stepIndex === 0}>
            <ArrowLeft className="size-5" aria-hidden />
          </button>
          <div className="text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/60">{t(`ধাপ ${current.section} / 9`, `Section ${current.section} / 9`)}</p>
            <p className="text-sm font-semibold text-ink">{sectionName}</p>
          </div>
          <LanguageSwitcher />
        </div>
        <div className="mx-auto max-w-2xl px-4 pb-3 sm:px-6">
          <div className="flex items-center justify-between text-[11px] text-ink/60 mb-1.5">
            <span>{t(`স্ক্রিন ${stepIndex + 1} / ${totalScreens}`, `Screen ${stepIndex + 1} / ${totalScreens}`)}</span>
            <span>{Math.round(progressPct)}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-black/10 overflow-hidden" role="progressbar" aria-valuenow={stepIndex + 1} aria-valuemin={1} aria-valuemax={totalScreens}>
            <div className="h-full rounded-full bg-ink transition-all duration-200" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 pb-32 pt-5 sm:px-6 sm:py-8 sm:pb-32">
        {rejectionReason ? (
          <div className="mb-5 rounded-2xl border border-sindoor/20 bg-white p-4 text-sm text-sindoor">
            <p className="font-semibold">{t("প্রোফাইলটি সংশোধন প্রয়োজন", "Profile needs changes")}</p>
            <p className="mt-1">{rejectionReason}</p>
          </div>
        ) : null}
        {current.key === "name" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ১.১", "Step 1.1")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("আপনাকে কী নামে ডাকব?", "What should we call you?")}</h1>
            </div>
            <Field label={t("প্রোফাইলে প্রদর্শিত নাম", "Profile display name")} htmlFor="displayName" required error={errors.displayName}>
              <Input id="displayName" value={payload.displayName} onChange={(e) => update("displayName", e.target.value)} maxLength={50} placeholder={t("যেমন: অনন্যা", "e.g. Ananya")} />
            </Field>
            <Field label={t("পুরো নাম", "Full name")} htmlFor="fullName" required error={errors.fullName} hint={t("আপনার পূর্ণ নাম গোপন থাকবে।", "Your full name stays private.")}>
              <Input id="fullName" value={payload.fullName} onChange={(e) => update("fullName", e.target.value)} maxLength={100} placeholder={t("আপনার পুরো নাম", "Your full name")} />
            </Field>
            <p className="text-sm leading-relaxed text-muted">{t("অন্য সদস্যরা আপনার প্রোফাইলে প্রদর্শিত নামটি দেখতে পাবেন। আপনার আসল পুরো নামটি সম্পূর্ণ গোপন রাখা হবে।", "Your display name is what others will see. Your full name stays completely private.")}</p>
          </Card>
        )}
        {current.key === "basic" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ১.২", "Step 1.2")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("চলুন, আপনার সম্পর্কে দু-একটি সহজ তথ্য জেনে নিই।", "Let's start with a few simple details.")}</h1>
            </div>
            <Field label={t("লিঙ্গ", "Gender")} required>
              <div className="grid grid-cols-2 gap-3">
                {GENDERS.map((g) => (
                  <RadioCard key={g} name="gender" value={g} checked={payload.gender === g} onChange={() => update("gender", g)} label={g === "female" ? t("মহিলা", "Female") : t("পুরুষ", "Male")} />
                ))}
              </div>
            </Field>
            <Field label={t("জন্ম তারিখ", "Date of birth")} htmlFor="dateOfBirth" required error={errors.dateOfBirth} hint={payload.gender === "male" ? t("পাত্রের বয়স অন্তত ২১ বছর হতে হবে।", "Minimum age for men is 21 years.") : t("পাত্রীর বয়স অন্তত ১৮ বছর হতে হবে।", "Minimum age for women is 18 years.")}>
              <Input id="dateOfBirth" type="date" max={new Date().toISOString().slice(0,10)} value={payload.dateOfBirth} onChange={(e) => update("dateOfBirth", e.target.value)} />
            </Field>
            <Field label={t("উচ্চতা", "Height")} htmlFor="heightCm" required error={errors.heightCm}>
              <div className="rounded-xl border border-black/10 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-ink">{formatInches(heightInches, isBn)}</span>
                  <span className="text-xs text-muted">4'6" – 7'0"</span>
                </div>
                <input id="heightCm" type="range" min={MIN_HEIGHT_INCHES} max={MAX_HEIGHT_INCHES} value={heightInches}
                  onChange={(e) => { const inc = Number(e.target.value); update("heightCm", feetInchesToCm(Math.floor(inc / 12), inc % 12)); }}
                  className="mt-3 w-full accent-[#080808]" />
              </div>
            </Field>
          </Card>
        )}
        {current.key === "marital" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ১.৩", "Step 1.3")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("জীবনের এই পর্যায়ে আপনার বৈবাহিক অবস্থা কী?", "Where are you in your life's journey right now?")}</h1>
            </div>
            <Field label={t("বৈবাহিক অবস্থা", "Marital status")} required error={errors.maritalStatus}>
              <div className="grid gap-3">
                {[
                  { v: "never_married", en: "Never married", bn: "অবিবাহিত" },
                  { v: "divorced", en: "Divorced", bn: "বিবাহবিচ্ছেদ হয়েছে" },
                  { v: "widowed", en: "Widowed", bn: "বিধবা / বিপত্নীক" },
                  { v: "awaiting_divorce", en: "Awaiting divorce", bn: "বিবাহবিচ্ছেদের প্রক্রিয়া চলছে" },
                ].map((o) => (
                  <RadioCard key={o.v} name="maritalStatus" value={o.v} checked={payload.maritalStatus === o.v} onChange={() => update("maritalStatus", o.v as any)} label={t(o.bn, o.en)} />
                ))}
              </div>
            </Field>
          </Card>
        )}
        {current.key === "location" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ২.১", "Step 2.1")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("আপনি এখন কোথায় থাকেন?", "Where do you call home right now?")}</h1>
            </div>
            <LocationDetector
              locale={locale}
              locations={activeLocations}
              currentLocalityId={payload.currentLocalityId}
              value={{ currentCountry: payload.currentCountry, currentState: payload.currentState, currentCity: payload.currentCity || null, currentDistrict: payload.currentDistrict, currentNeighbourhood: payload.currentNeighbourhood, currentPostalCode: null, locationConfirmed: payload.locationConfirmed }}
              onChange={(next) => {
                setPayload((prev) => ({ ...prev, currentCountry: next.currentCountry, currentState: next.currentState, currentCity: next.currentCity ?? "", currentDistrict: next.currentDistrict, currentNeighbourhood: next.currentNeighbourhood, currentPostalCode: null, locationConfirmed: next.locationConfirmed }));
                clearErr("currentCity");
              }}
              onKolkataLocalityDetected={(localityId) => { update("currentLocalityId", localityId ?? ""); }}
            />
            {errors.currentCity ? <p className="text-xs font-medium text-sindoor" role="alert">{errors.currentCity}</p> : null}

            <div className="pt-2 border-t border-black/[0.06]">
              <h2 className="text-lg font-semibold text-ink">{t("আপনার আদি বাড়ি বা শেকড় কোথায়?", "And where are your roots? (Your hometown)")}</h2>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <RadioCard name="adiBariSame" value="yes" checked={adiBariSame} onChange={() => { setAdiBariSame(true); setPayload((p)=>({...p, hometownCountry:p.currentCountry, hometownState:p.currentState ?? "", hometownCity:p.currentCity})); clearErr("hometownCity"); }} label={t("বর্তমান ঠিকানার মতোই", "Same as current location")} />
                <RadioCard name="adiBariSame" value="no" checked={!adiBariSame} onChange={() => { setAdiBariSame(false); setPayload((p)=>({...p, hometownCountry:"India", hometownState:"", hometownCity:""})); }} label={t("অন্য জায়গায়", "Different location")} />
              </div>
              <div className="mt-4">
                <WorldPlaceSelector
                  country={(adiBariSame ? payload.currentCountry : payload.hometownCountry) || "India"}
                  state={(adiBariSame ? payload.currentState : payload.hometownState) || null}
                  city={(adiBariSame ? payload.currentCity : payload.hometownCity) || null}
                  locale={locale}
                  disabled={adiBariSame}
                  idPrefix="hometown"
                  onChange={(next) => { setPayload((prev) => ({ ...prev, hometownCountry: next.country, hometownState: next.state ?? "", hometownCity: next.city ?? "" })); clearErr("hometownCity"); }}
                />
                {errors.hometownCity ? <p className="mt-2 text-xs font-medium text-sindoor" role="alert">{errors.hometownCity}</p> : null}
              </div>
            </div>
          </Card>
        )}
        {current.key === "settlement" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ২.২", "Step 2.2")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("বৃহত্তর কলকাতার কোন এলাকায় নিজের সংসার গড়তে চান?", "Where in Greater Kolkata would you love to build your home?")}</h1>
              <p className="mt-2 text-sm text-muted">{t("এটি বিয়ের পর আপনি যেখানে বসতি গড়তে চান তা জানায়।", "This is about where you personally envision settling down after marriage.")}</p>
            </div>
            <label className={cn("flex items-center gap-3 rounded-xl border px-4 py-3 cursor-pointer", openToAnyKolkata ? "border-ink/30 bg-mustard/10" : "border-black/10 bg-white")}>
              <input type="checkbox" className="size-5 accent-[#080808]" checked={openToAnyKolkata} onChange={(e)=>{ setOpenToAnyKolkata(e.target.checked); clearErr("settlementAreaIds"); }} />
              <span>
                <span className="block text-sm font-medium text-ink">{t("বৃহত্তর কলকাতার যেকোনো ভালো এলাকায় থাকতে আমি আগ্রহী।", "I'm open to anywhere in Greater Kolkata.")}</span>
              </span>
            </label>
            <div>
              <p className="mb-2 text-sm font-medium text-ink">{t("নির্দিষ্ট এলাকা বেছে নিন (ঐচ্ছিক)", "Choose specific areas (optional)")}</p>
              <LocalityMultiPicker locations={activeLocations} selected={payload.settlementAreaIds.filter(id=>id!=="__anywhere_greater_kolkata__")} onChange={(ids)=>{ update("settlementAreaIds", ids); clearErr("settlementAreaIds"); }} locale={locale} />
            </div>
            {errors.settlementAreaIds ? <p className="text-xs font-medium text-sindoor" role="alert">{errors.settlementAreaIds}</p> : null}
          </Card>
        )}
        {current.key === "education" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ৩.১", "Step 3.1")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("আপনার পড়াশোনার পথচলা সম্পর্কে একটু বলুন।", "Tell us about your academic journey.")}</h1>
            </div>
            <Field label={t("সর্বোচ্চ শিক্ষাগত যোগ্যতা", "Highest qualification")} htmlFor="qualification" required error={errors.qualification}>
              <Select id="qualification" value={payload.qualification ?? ""} onChange={(e)=>update("qualification", (e.target.value || null) as any)}>
                <option value="">{t("বেছে নিন", "Select")}</option>
                {EDUCATION_LEVELS.map((lvl) => <option key={lvl} value={lvl}>{({higher_secondary:t("উচ্চ মাধ্যমিক","Higher Secondary"),diploma:t("ডিপ্লোমা","Diploma"),bachelor:t("স্নাতক","Bachelor's"),master:t("স্নাতকোত্তর","Master's"),professional:t("পেশাগত ডিগ্রি","Professional Qualification"),doctorate:t("ডক্টরেট","Doctorate")} as any)[lvl] ?? lvl}</option>)}
              </Select>
            </Field>
            <Field label={t("কলেজ / বিশ্ববিদ্যালয়", "College / University")} htmlFor="institution" required error={errors.institution}>
              <Input id="institution" value={payload.institution} onChange={(e)=>update("institution", e.target.value)} maxLength={120} placeholder={t("আপনার প্রতিষ্ঠান", "Your college/university")} />
            </Field>
          </Card>
        )}

        {current.key === "profession" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ৩.২", "Step 3.2")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("বর্তমানে আপনি কী কাজের সাথে যুক্ত?", "What keeps you busy these days?")}</h1>
            </div>
            <Field label={t("পেশা", "Occupation")} htmlFor="occupation" required error={errors.occupation}>
              <Input id="occupation" value={payload.occupation} onChange={(e)=>update("occupation", e.target.value)} maxLength={120} placeholder={t("যেমন: সফটওয়্যার ইঞ্জিনিয়ার, শিক্ষক, ব্যবসায়ী", "e.g. Software engineer, Teacher, Business owner")} />
            </Field>
            <Field label={t("কর্মসংস্থানের ধরন", "Employment type")} htmlFor="employmentType" required error={errors.employmentType}>
              <Select id="employmentType" value={payload.employmentType ?? ""} onChange={(e)=>update("employmentType", (e.target.value || null) as any)}>
                <option value="">{t("বেছে নিন", "Select")}</option>
                {EMPLOYMENT_TYPES.map((v) => <option key={v} value={v}>{({private_job:t("বেসরকারি চাকরি","Private job"),government_job:t("সরকারি চাকরি","Government job"),business:t("ব্যবসা","Business"),self_employed:t("স্বনিযুক্ত","Self-employed"),professional_practice:t("পেশাগত অনুশীলন","Professional practice"),academic:t("শিক্ষাক্ষেত্র","Academic"),student:t("শিক্ষার্থী","Student"),not_working:t("বর্তমানে কর্মরত নন / বিরতি","Not working / taking a break"),other:t("অন্যান্য","Other")} as any)[v] ?? v}</option>)}
              </Select>
            </Field>
            <Field label={t("কর্মস্থল / প্রতিষ্ঠান", "Employer / Organisation")} htmlFor="employer" hint={t("ঐচ্ছিক", "Optional")}>
              <Input id="employer" value={payload.employer} onChange={(e)=>update("employer", e.target.value)} maxLength={120} />
            </Field>
            <Field label={t("কর্মস্থানের অবস্থান", "Work location")} htmlFor="workLocation">
              <Input id="workLocation" value={payload.workLocation} onChange={(e)=>update("workLocation", e.target.value)} maxLength={120} placeholder={t("যেমন: সল্ট লেক, কলকাতা", "e.g. Salt Lake, Kolkata")} />
            </Field>
            <Field label={t("বার্ষিক আয়", "Annual income")} htmlFor="incomeRange" required error={errors.incomeRange}>
              <Select id="incomeRange" value={payload.incomeRange ?? ""} onChange={(e)=>update("incomeRange", (e.target.value || null) as any)}>
                <option value="">{t("বেছে নিন", "Select")}</option>
                {INCOME_RANGES.map((v) => <option key={v} value={v}>{({below_5l:t("৫ লক্ষের নিচে","Below 5 lakh"),"5_10l":t("৫–১০ লক্ষ","5–10 lakh"),"10_20l":t("১০–২০ লক্ষ","10–20 lakh"),"20_35l":t("২০–৩৫ লক্ষ","20–35 lakh"),"35_50l":t("৩৫–৫০ লক্ষ","35–50 lakh"),above_50l:t("৫০ লক্ষের বেশি","Above 50 lakh"),prefer_not_to_say:t("জানাতে আগ্রহী নই","Prefer not to say")} as any)[v] ?? v}</option>)}
              </Select>
            </Field>
          </Card>
        )}
        {current.key === "family_bg" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ৪.১", "Step 4.1")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("যাঁদের ছায়ায় বড় হয়েছেন, সেই পরিবারটি সম্পর্কে বলুন।", "Tell us about the people who shaped you.")}</h1>
            </div>
            <Field label={t("পরিবারের ধরন", "Family type")} required error={errors.familyType}>
              <div className="grid gap-3 sm:grid-cols-3">
                {FAMILY_TYPES.map((ft) => (
                  <RadioCard key={ft} name="familyType" value={ft} checked={payload.familyType === ft} onChange={()=>update("familyType", ft)} label={({nuclear:t("একক","Nuclear"),joint:t("যৌথ","Joint"),other:t("অন্যান্য","Other")} as any)[ft]} />
                ))}
              </div>
            </Field>
            <Field label={t("পরিবারের মোট সদস্য সংখ্যা", "Total family members")} htmlFor="familyMembersCount" required error={errors.familyMembersCount}>
              <Input id="familyMembersCount" type="number" min={1} max={20} value={payload.familyMembersCount ?? ""} onChange={(e)=>update("familyMembersCount", e.target.value ? Math.min(20, Math.max(1, Math.round(Number(e.target.value)))) : null)} placeholder={t("যেমন: ৪", "e.g. 4")} />
            </Field>
            <Field label={t("পরিবারের পরিচয়", "Family introduction")} htmlFor="familyIntro" required error={errors.familyIntro} hint={t(`${payload.familyIntro.length} / 2000`, `${payload.familyIntro.length} / 2000`)}>
              <Textarea id="familyIntro" rows={4} value={payload.familyIntro} onChange={(e)=>update("familyIntro", e.target.value)} maxLength={2000} placeholder={t("আপনার পরিবারের সম্পর্কে একটু লিখুন...", "Write a little about your family...")} />
            </Field>
          </Card>
        )}

        {current.key === "family_members" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ৪.২", "Step 4.2")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("পরিবারের অন্য সদস্যদের সম্পর্কে আরও একটু জানাই।", "A little more about your loved ones.")}</h1>
            </div>
            <Field label={t("বাবার পেশা", "Father's occupation")} htmlFor="fatherOccupation">
              <Input id="fatherOccupation" value={payload.fatherOccupation} onChange={(e)=>update("fatherOccupation", e.target.value)} maxLength={120} placeholder={t("যেমন: ব্যবসায়ী, অবসরপ্রাপ্ত", "e.g. Business, Retired")} />
            </Field>
            <Field label={t("মায়ের পেশা", "Mother's occupation")} htmlFor="motherOccupation">
              <Input id="motherOccupation" value={payload.motherOccupation} onChange={(e)=>update("motherOccupation", e.target.value)} maxLength={120} placeholder={t("যেমন: গৃহিণী, শিক্ষক", "e.g. Homemaker, Teacher")} />
            </Field>
            <Field label={t("আপনার কি ভাইবোন আছে?", "Do you have siblings?")} required error={errors.siblings}>
              <div className="grid grid-cols-2 gap-3">
                <RadioCard name="siblingHas" value="yes" checked={siblingHas === "yes"} onChange={()=>{ setSiblingHas("yes"); clearErr("siblings"); syncSiblings("yes", siblingCount, siblingDetails); }} label={t("হ্যাঁ", "Yes")} />
                <RadioCard name="siblingHas" value="no" checked={siblingHas === "no"} onChange={()=>{ setSiblingHas("no"); clearErr("siblings"); update("siblings","No"); }} label={t("না", "No")} />
              </div>
            </Field>
            {siblingHas === "yes" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("ভাইবোনের সংখ্যা", "Number of siblings")} htmlFor="siblingCount">
                  <Input id="siblingCount" type="number" min={1} max={15} value={siblingCount} onChange={(e)=>{ setSiblingCount(e.target.value); syncSiblings("yes", e.target.value, siblingDetails); }} placeholder={t("যেমন: ২", "e.g. 2")} />
                </Field>
                <Field label={t("ভাইবোনের বিবরণ", "Sibling details")} htmlFor="siblingDetails" error={errors.siblingDetails}>
                  <Input id="siblingDetails" value={siblingDetails} onChange={(e)=>{ setSiblingDetails(e.target.value); syncSiblings("yes", siblingCount, e.target.value); clearErr("siblingDetails"); }} maxLength={160} placeholder={t("যেমন: ১ বড় ভাই, বিবাহিত", "e.g. 1 elder brother, married")} />
                </Field>
              </div>
            ) : null}
          </Card>
        )}
        {current.key === "lifestyle" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ৫.১", "Step 5.1")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("আপনার প্রতিদিনের জীবনযাপন কেমন?", "A glimpse into your everyday life.")}</h1>
            </div>
            <Field label={t("খাদ্যাভ্যাস কী?", "What is your food preference?")} required error={errors.diet}>
              <div className="grid gap-3 sm:grid-cols-2">
                {DIETS.map((v) => (
                  <RadioCard key={v} name="diet" value={v} checked={payload.diet === v} onChange={()=>{ update("diet", v); clearErr("diet"); }} label={({vegetarian:t("নিরামিষ","Vegetarian"),non_vegetarian:t("আমিষ","Non-vegetarian"),eggetarian:t("ডিম-নিরামিষ","Eggetarian"),vegan:t("ভেগান","Vegan"),pescatarian:t("মাছ-নিরামিষ","Pescatarian"),jain:t("জৈন","Jain")} as any)[v] ?? v} />
                ))}
              </div>
            </Field>
            <Field label={t("আপনি কি ধূমপান করেন?", "Do you smoke?")} required error={errors.smoking}>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[{v:"regularly",bn:"হ্যাঁ",en:"Yes"},{v:"never",bn:"না",en:"No"},{v:"occasionally",bn:"মাঝেমধ্যে",en:"Occasionally"},{v:"prefer_not_to_say",bn:"বলতে চাই না",en:"Prefer not to say"}].map((o)=>(
                  <RadioCard key={o.v} name="smoking" value={o.v} checked={payload.smoking === (o.v as any)} onChange={()=>{ update("smoking", o.v as any); clearErr("smoking"); }} label={t(o.bn,o.en)} />
                ))}
              </div>
            </Field>
            <Field label={t("আপনি কি মদ্যপান করেন?", "Do you drink?")} required error={errors.drinking}>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[{v:"regularly",bn:"হ্যাঁ",en:"Yes"},{v:"never",bn:"না",en:"No"},{v:"occasionally",bn:"মাঝেমধ্যে",en:"Occasionally"},{v:"prefer_not_to_say",bn:"বলতে চাই না",en:"Prefer not to say"}].map((o)=>(
                  <RadioCard key={o.v} name="drinking" value={o.v} checked={payload.drinking === (o.v as any)} onChange={()=>{ update("drinking", o.v as any); clearErr("drinking"); }} label={t(o.bn,o.en)} />
                ))}
              </div>
            </Field>
          </Card>
        )}

        {current.key === "interests" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ৫.২", "Step 5.2")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("অবসর সময়ে কী করতে আপনার সবচেয়ে ভালো লাগে?", "What brings a smile to your face in your free time?")}</h1>
            </div>
            <div className="flex flex-wrap gap-2">
              {interestsOptions.map((opt) => {
                const on = payload.interests.includes(opt);
                return (
                  <button type="button" key={opt} onClick={()=>{ const next = on ? payload.interests.filter(x=>x!==opt) : [...payload.interests, opt]; update("interests", next); clearErr("interests"); }}
                    className={cn("rounded-full border px-4 py-2 text-sm transition-colors", on ? "border-ink/30 bg-mustard/15 text-ink font-medium" : "border-black/10 bg-white text-ink/80 hover:bg-black/[0.02]")}>
                    {isBn ? (interestsOptionsBn[opt] || opt) : opt}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <Input id="interestInput" value={interestDraft} onChange={(e)=>setInterestDraft(e.target.value)} placeholder={t("নিজের আগ্রহ লিখুন", "Add your own")} onKeyDown={(e)=>{ if(e.key==='Enter'){ e.preventDefault(); const v=interestDraft.trim(); if(v && !payload.interests.includes(v)){ update("interests", [...payload.interests, v].slice(0,20)); clearErr("interests"); } setInterestDraft(""); } }} />
              <Button type="button" variant="outline" onClick={()=>{ const v=interestDraft.trim(); if(v && !payload.interests.includes(v)){ update("interests", [...payload.interests, v].slice(0,20)); clearErr("interests"); } setInterestDraft(""); }}>{t("যোগ করুন","Add")}</Button>
            </div>
            {payload.interests.length > 0 ? <p className="text-xs text-muted">{t(`নির্বাচিত: ${payload.interests.length}`, `Selected: ${payload.interests.length}`)}</p> : null}
            {errors.interests ? <p className="text-xs font-medium text-sindoor" role="alert">{errors.interests}</p> : null}
          </Card>
        )}
        {current.key === "about" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ৬.১", "Step 6.1")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("নিজের ভাষায়, আপনি মানুষ হিসেবে কেমন?", "In your own words, who are you?")}</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted">{t("আপনার স্বভাব, ছোটখাটো ভালো লাগা এবং একটি সম্পর্কে কোন বিষয়গুলো আপনার কাছে সবচেয়ে বেশি মূল্যবান, তা মন খুলে লিখুন।", "Share a bit about your nature, the little things you love, and what truly matters to you in a relationship.")}</p>
            </div>
            <Field label={t("নিজের সম্পর্কে", "About you")} htmlFor="about" required error={errors.about} hint={t(`${payload.about.length} / 2000`, `${payload.about.length} / 2000`)}>
              <Textarea id="about" rows={6} value={payload.about} onChange={(e)=>update("about", e.target.value)} maxLength={2000} placeholder={t("আপনার স্বভাব, মূল্যবোধ ও জীবনসঙ্গীর কাছে কী আশা করেন...", "Your personality, values, and what you hope for in a partner...")} />
            </Field>
          </Card>
        )}

        {current.key === "traditional" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ৬.২", "Step 6.2")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("ঐতিহ্য ও পারিবারিক পরিচয়ের আরও কয়েকটি তথ্য।", "A few traditional details, if you'd like to share.")}</h1>
              <p className="mt-2 text-sm text-muted">{t("এই তথ্যগুলো ঐচ্ছিক। চাইলে পরে যোগ করতে পারবেন।", "These details are optional. You can add them later if you like.")}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("সম্প্রদায়", "Community")} htmlFor="community">
                <Input id="community" value={payload.community} onChange={(e)=>update("community", e.target.value)} maxLength={60} placeholder={t("যেমন: বাঙালি হিন্দু", "e.g. Bengali Hindu")} />
              </Field>
              <Field label={t("জাতি/বর্ণ", "Caste")} htmlFor="caste">
                <Select id="caste" value={payload.caste ?? ""} onChange={(e)=>update("caste", (e.target.value || null) as any)}>
                  <option value="">{t("বেছে নিন", "Select")}</option>
                  {CASTES.map((c) => <option key={c} value={c}>{c.replace(/_/g," ").replace(/\b\w/g, (m)=>m.toUpperCase())}</option>)}
                </Select>
              </Field>
              <Field label={t("গোত্র", "Gotra")} htmlFor="gotra">
                <Input id="gotra" value={payload.gotra} onChange={(e)=>update("gotra", e.target.value)} maxLength={60} />
              </Field>
              <Field label={t("রাশি", "Rashi")} htmlFor="rashi">
                <Select id="rashi" value={payload.rashi} onChange={(e)=>update("rashi", e.target.value)}>
                  <option value="">{t("বেছে নিন", "Select")}</option>
                  {RASHIS.map((r) => <option key={r} value={r}>{r}</option>)}
                </Select>
              </Field>
              <Field label={t("নক্ষত্র", "Nakshatra")} htmlFor="nakshatra">
                <Select id="nakshatra" value={payload.nakshatra} onChange={(e)=>update("nakshatra", e.target.value)}>
                  <option value="">{t("বেছে নিন", "Select")}</option>
                  {NAKSHATRAS.map((n) => <option key={n} value={n}>{n}</option>)}
                </Select>
              </Field>
              <Field label={t("মাঙ্গলিক অবস্থা", "Manglik status")} htmlFor="manglikStatus">
                <Select id="manglikStatus" value={payload.manglikStatus ?? ""} onChange={(e)=>update("manglikStatus", (e.target.value || null) as any)}>
                  <option value="">{t("বেছে নিন", "Select")}</option>
                  {MANGLIK_STATUSES.map((m) => <option key={m} value={m}>{({manglik:t("মাঙ্গলিক","Manglik"),non_manglik:t("নন-মাঙ্গলিক","Non-manglik"),anshik:t("আংশিক","Anshik"),unknown:t("জানা নেই","Unknown")} as any)[m] ?? m}</option>)}
                </Select>
              </Field>
              <Field label={t("জন্ম সময়", "Birth time")} htmlFor="birthTime">
                <Input id="birthTime" type="time" value={payload.birthTime} onChange={(e)=>update("birthTime", e.target.value)} />
              </Field>
              <Field label={t("জন্মস্থান", "Birthplace")} htmlFor="birthPlace">
                <Input id="birthPlace" value={payload.birthPlace} onChange={(e)=>update("birthPlace", e.target.value)} maxLength={80} placeholder={t("শহর/জেলা", "City/District")} />
              </Field>
            </div>
          </Card>
        )}
        {current.key === "pref_basic" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ৭.১", "Step 7.1")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("জীবনসঙ্গীর মধ্যে কোন বিষয়গুলো আপনার কাছে স্বাচ্ছন্দ্যের?", "Picture your future partner—what feels right to you?")}</h1>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("সর্বনিম্ন বয়স", "Minimum age")} htmlFor="minAge">
                <Input id="minAge" type="number" min={18} max={70} value={payload.preferences.minAge} onChange={(e)=>updatePref("minAge", Math.max(18, Math.min(70, Number(e.target.value)||18)))} />
              </Field>
              <Field label={t("সর্বোচ্চ বয়স", "Maximum age")} htmlFor="maxAge" error={errors.prefAge}>
                <Input id="maxAge" type="number" min={18} max={70} value={payload.preferences.maxAge} onChange={(e)=>updatePref("maxAge", Math.max(18, Math.min(70, Number(e.target.value)||18)))} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("সর্বনিম্ন উচ্চতা", "Minimum height")}>
                <div className="rounded-xl border border-black/10 bg-white p-4">
                  <div className="text-sm font-semibold text-ink mb-2">{formatInches(cmToTotalInches(payload.preferences.minHeightCm,60), isBn)}</div>
                  <input type="range" min={MIN_HEIGHT_INCHES} max={MAX_HEIGHT_INCHES} value={cmToTotalInches(payload.preferences.minHeightCm,60)} onChange={(e)=>{ const inc=Number(e.target.value); updatePref("minHeightCm", feetInchesToCm(Math.floor(inc/12), inc%12)); }} className="w-full accent-[#080808]" />
                </div>
              </Field>
              <Field label={t("সর্বোচ্চ উচ্চতা", "Maximum height")}>
                <div className="rounded-xl border border-black/10 bg-white p-4">
                  <div className="text-sm font-semibold text-ink mb-2">{formatInches(cmToTotalInches(payload.preferences.maxHeightCm,73), isBn)}</div>
                  <input type="range" min={MIN_HEIGHT_INCHES} max={MAX_HEIGHT_INCHES} value={cmToTotalInches(payload.preferences.maxHeightCm,73)} onChange={(e)=>{ const inc=Number(e.target.value); updatePref("maxHeightCm", feetInchesToCm(Math.floor(inc/12), inc%12)); }} className="w-full accent-[#080808]" />
                </div>
              </Field>
            </div>
            <Field label={t("বৈবাহিক অবস্থা", "Marital status")} required error={errors.prefMarital}>
              <div className="flex flex-wrap gap-2">
                {MARITAL_STATUSES.map((s) => { const on = payload.preferences.maritalStatuses.includes(s); const label = ({never_married:t("অবিবাহিত","Never married"),divorced:t("বিবাহবিচ্ছেদ","Divorced"),widowed:t("বিধবা/বিপত্নীক","Widowed"),awaiting_divorce:t("বিবাহবিচ্ছেদ প্রক্রিয়াধীন","Awaiting divorce")} as any)[s] || s;
                  return <button type="button" key={s} onClick={()=>{ const next = on ? payload.preferences.maritalStatuses.filter(x=>x!==s) : [...payload.preferences.maritalStatuses, s]; updatePref("maritalStatuses", next as any); clearErr("prefMarital"); }} className={cn("rounded-full border px-4 py-2 text-sm transition-colors", on?"border-ink/30 bg-mustard/15 text-ink font-medium":"border-black/10 bg-white text-ink/80 hover:bg-black/[0.02]")}>{label}</button>; })}
              </div>
            </Field>
          </Card>
        )}
        {current.key === "pref_career" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ৭.২", "Step 7.2")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("পড়াশোনা ও কর্মজীবনের ক্ষেত্রে আপনার পছন্দ কী?", "What about their education and career?")}</h1>
            </div>
            <Field label={t("শিক্ষাগত যোগ্যতা", "Education")} required error={errors.prefEducation}>
              <div className="flex flex-wrap gap-2">
                {EDUCATION_LEVELS.map((lvl) => { const on = payload.preferences.educationLevels.includes(lvl); const label = ({higher_secondary:t("উচ্চ মাধ্যমিক","Higher Secondary"),diploma:t("ডিপ্লোমা","Diploma"),bachelor:t("স্নাতক","Bachelor's"),master:t("স্নাতকোত্তর","Master's"),professional:t("পেশাগত","Professional"),doctorate:t("ডক্টরেট","Doctorate")} as any)[lvl] || lvl;
                  return <button type="button" key={lvl} onClick={()=>{ const next = on ? payload.preferences.educationLevels.filter(x=>x!==lvl) : [...payload.preferences.educationLevels, lvl]; updatePref("educationLevels", next as any); clearErr("prefEducation"); }} className={cn("rounded-full border px-4 py-2 text-sm transition-colors", on?"border-ink/30 bg-mustard/15 text-ink font-medium":"border-black/10 bg-white text-ink/80 hover:bg-black/[0.02]")}>{label}</button>; })}
              </div>
            </Field>
            <Field label={t("পেশা (ঐচ্ছিক)", "Occupation (optional)")} hint={t("কমা দিয়ে আলাদা করুন বা Enter চাপুন", "Separate with comma or press Enter")}>
              <Input id="prefOccupations" placeholder={t("যেমন: ডাক্তার, ইঞ্জিনিয়ার", "e.g. Doctor, Engineer")} onKeyDown={(e)=>{ if(e.key==='Enter'){ e.preventDefault(); const v=(e.currentTarget.value||'').trim(); if(v){ const parts=v.split(',').map(x=>x.trim()).filter(Boolean); updatePref("occupations", Array.from(new Set([...(payload.preferences.occupations||[]), ...parts])).slice(0,20)); e.currentTarget.value=''; } } }} />
              <div className="mt-2 flex flex-wrap gap-2">
                {(payload.preferences.occupations||[]).map((o) => <button type="button" key={o} onClick={()=>updatePref("occupations", (payload.preferences.occupations||[]).filter(x=>x!==o))} className="rounded-full border border-black/10 bg-white px-3 py-1.5 text-sm">{o} ×</button>)}
              </div>
            </Field>
            <Field label={t("কর্মসংস্থানের ধরন (ঐচ্ছিক)", "Employment type (optional)")} hint={t("এই তথ্যটি ঐচ্ছিক।", "This is optional.")}>
              <p className="text-sm text-muted">{t("আপনি চাইলে পর্যালোচনা নোটে এই পছন্দ উল্লেখ করতে পারেন।", "You can mention this preference in your notes if you like.")}</p>
            </Field>
          </Card>
        )}
        {current.key === "pref_lifestyle" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ৭.৩", "Step 7.3")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("মনের মিলনের পাশাপাশি আর কী কী বিষয় আপনার কাছে গুরুত্বপূর্ণ?", "What else helps make a great match for you?")}</h1>
            </div>
            <Field label={t("খাদ্যাভ্যাস", "Diet")} required error={errors.prefDiet}>
              <div className="flex flex-wrap gap-2">
                {DIETS.map((v) => { const on = payload.preferences.dietPreferences.includes(v); const label = ({vegetarian:t("নিরামিষ","Vegetarian"),non_vegetarian:t("আমিষ","Non-vegetarian"),eggetarian:t("ডিম-নিরামিষ","Eggetarian"),vegan:t("ভেগান","Vegan"),pescatarian:t("মাছ-নিরামিষ","Pescatarian"),jain:t("জৈন","Jain")} as any)[v] || v;
                  return <button type="button" key={v} onClick={()=>{ const next = on ? payload.preferences.dietPreferences.filter(x=>x!==v) : [...payload.preferences.dietPreferences, v]; updatePref("dietPreferences", next as any); clearErr("prefDiet"); }} className={cn("rounded-full border px-4 py-2 text-sm transition-colors", on?"border-ink/30 bg-mustard/15 text-ink font-medium":"border-black/10 bg-white text-ink/80 hover:bg-black/[0.02]")}>{label}</button>; })}
              </div>
            </Field>

            <Field label={t("জাতি/বর্ণ (ঐচ্ছিক)", "Caste (optional)")}>
              <div className="flex flex-wrap gap-2">
                {(CASTE_PREFERENCES as unknown as string[]).map((c) => { const on = (payload.preferences.castePreferences||[]).includes(c); return <button type="button" key={c} onClick={()=>{ const next = on ? (payload.preferences.castePreferences||[]).filter(x=>x!==c) : [...(payload.preferences.castePreferences||[]), c]; updatePref("castePreferences", next as any); }} className={cn("rounded-full border px-4 py-2 text-sm transition-colors", on?"border-ink/30 bg-mustard/15 text-ink font-medium":"border-black/10 bg-white text-ink/80 hover:bg-black/[0.02]")}>{c.replace(/_/g," ")}</button>; })}
              </div>
            </Field>
            <Field label={t("পছন্দের বৃহত্তর কলকাতার এলাকা (ঐচ্ছিক)", "Preferred Greater Kolkata areas (optional)")}>
              <LocalityMultiPicker locations={activeLocations} selected={payload.preferences.preferredAreaIds || []} onChange={(ids)=>updatePref("preferredAreaIds", ids)} locale={locale} />
            </Field>
            <div className="rounded-xl border border-black/10 bg-black/[0.02] p-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input type="checkbox" className="mt-1 size-5 accent-[#080808]" checked={payload.preferences.strictPreferences} onChange={(e)=>updatePref("strictPreferences", e.target.checked)} />
                <span>
                  <span className="block text-sm font-medium text-ink">{t("কেবল আমার পছন্দের সাথে পুরোপুরি মেলে, এমন প্রোফাইলগুলোই দেখান।", "Only show profiles that strictly match these preferences.")}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">{t("এটি চালু করলে প্রোফাইলের সংখ্যা কিছুটা কমে যেতে পারে। তবে চাইলে পরে যেকোনো সময় এটি পরিবর্তন করতে পারবেন।", "Turning this on may show fewer matches, though you can always relax or change this later.")}</span>
                </span>
              </label>
            </div>
          </Card>
        )}
        {current.key === "discovery" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ৮.১", "Step 8.1")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("শুভসূত্রে আপনি কাদের সাথে পরিচিত হতে চান?", "Who would you like to meet on Shubhoshutro?")}</h1>
            </div>
            <div className="grid gap-3">
              <label className={cn("flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-4 transition-colors", payload.preferences.settlementRequired ? "border-ink/30 bg-mustard/10" : "border-black/10 bg-white hover:bg-black/[0.02]")}>
                <input type="radio" name="discoveryScope" className="mt-1 size-5 accent-[#080808]" checked={payload.preferences.settlementRequired === true} onChange={()=>updatePref("settlementRequired", true)} />
                <span>
                  <span className="block text-base font-medium text-ink">{t("যাঁরা বর্তমানে বৃহত্তর কলকাতাতেই থাকেন, শুধু তাঁদেরই দেখান।", "Only people currently living in Greater Kolkata")}</span>
                </span>
              </label>
              <label className={cn("flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-4 transition-colors", payload.preferences.settlementRequired === false ? "border-ink/30 bg-mustard/10" : "border-black/10 bg-white hover:bg-black/[0.02]")}>
                <input type="radio" name="discoveryScope" className="mt-1 size-5 accent-[#080808]" checked={payload.preferences.settlementRequired === false} onChange={()=>updatePref("settlementRequired", false)} />
                <span>
                  <span className="block text-base font-medium text-ink">{t("যাঁরা যেখানেই থাকুন না কেন (ভবিষ্যতে কলকাতায় ফিরতে চান), সবার প্রোফাইল দেখান।", "People living anywhere")}</span>
                  <span className="mt-1 block text-sm text-muted">{t("যাঁরা যেখানেই থাকুন না কেন, সবার প্রোফাইল দেখান।", "Show profiles of people living anywhere.")}</span>
                </span>
              </label>
            </div>
          </Card>
        )}
        {current.key === "photos" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ৯.১", "Step 9.1")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("চলুন, আপনার সুন্দর কিছু ছবি যোগ করি।", "Let's add a warm face to your story.")}</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted">{t("স্পষ্ট ও স্বাভাবিক ছবি অন্যদের মনে সহজেই আস্থা ও আন্তরিকতা তৈরি করে।", "Clear, natural photos help build instant trust and warmth.")}</p>
            </div>
            <div className="rounded-2xl border border-dashed border-black/15 bg-black/[0.02] p-6 text-center">
              <p className="text-sm text-muted mb-4">{t("আপনার প্রোফাইল ছবি যোগ করুন, সাজান এবং প্রধান ছবি নির্বাচন করুন।", "Add your photos, reorder them, and choose a primary photo.")}</p>
              <a href="/profile/photos" className={cn("inline-flex items-center justify-center rounded-xl bg-ink text-shankha px-5 py-3 text-sm font-semibold hover:bg-ink/90")}>{t("ছবি যোগ / পরিচালনা করুন", "Add / manage photos")}</a>
              <p className="mt-3 text-xs text-muted">{t("ছবি আপলোড করা হলে এখানে ফিরে এসে চালিয়ে যান।", "After uploading, come back here and continue.")}</p>
            </div>
            <div className="text-xs text-muted space-y-1">
              <p>{t("• অন্তত ১টি স্পষ্ট ছবি দিন।", "• Add at least 1 clear photo.")}</p>
              <p>{t("• প্রথম ছবিটি আপনার প্রধান ছবি হবে।", "• The first photo becomes your primary photo.")}</p>
            </div>
          </Card>
        )}
        {current.key === "review" && (
          <Card className="space-y-6 p-6 sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">{t("ধাপ ৯.২", "Step 9.2")}</p>
              <h1 className="mt-2 font-display text-2xl font-bold text-ink">{t("প্রায় শেষ! চলুন, সব তথ্য একবার দেখে নেওয়া যাক।", "Almost there! Take one last look.")}</h1>
            </div>

            {[
              { title: t("আপনার সম্পর্কে","About you"), to: "name", items: [payload.displayName, payload.fullName, payload.gender, payload.dateOfBirth, payload.heightCm ? formatInches(cmToTotalInches(payload.heightCm,65), isBn) : "", payload.maritalStatus].filter(Boolean) },
              { title: t("অবস্থান ও কলকাতার পরিকল্পনা","Location & Kolkata plans"), to: "location", items: [payload.currentCity, payload.currentCountry, adiBariSame ? t("আদি বাড়ি: বর্তমান ঠিকানার মতোই","Hometown: same as current") : payload.hometownCity, openToAnyKolkata ? t("বৃহত্তর কলকাতার যেকোনো এলাকা","Open to anywhere in Greater Kolkata") : payload.settlementAreaIds.map(locLabel).filter(Boolean).slice(0,4).join(", ")].filter(Boolean) },
              { title: t("শিক্ষা ও কর্মজীবন","Education & career"), to: "education", items: [payload.qualification, payload.institution, payload.occupation, payload.employmentType, payload.incomeRange].filter(Boolean) as string[] },
              { title: t("পরিবার","Family"), to: "family_bg", items: [payload.familyType, payload.familyMembersCount ? String(payload.familyMembersCount) : "", payload.fatherOccupation, payload.motherOccupation, payload.siblings].filter(Boolean) as string[] },
              { title: t("জীবনযাপন ও আগ্রহ","Lifestyle & interests"), to: "lifestyle", items: [payload.diet, payload.smoking, payload.drinking, ...(payload.interests||[]).slice(0,6)].filter(Boolean) as string[] },
              { title: t("ব্যক্তিগত পরিচয়","Personal introduction"), to: "about", items: [payload.about ? (payload.about.slice(0,120) + (payload.about.length>120?"…":"")) : ""].filter(Boolean) },
              { title: t("জীবনসঙ্গীর পছন্দ","Partner preferences"), to: "pref_basic", items: [`${payload.preferences.minAge}-${payload.preferences.maxAge}`, (payload.preferences.maritalStatuses||[]).join(", "), (payload.preferences.educationLevels||[]).join(", ")].filter(Boolean) },
              { title: t("ডিসকভারি পছন্দ","Discovery preferences"), to: "discovery", items: [payload.preferences.settlementRequired ? t("শুধু বৃহত্তর কলকাতা","Only Greater Kolkata") : t("যেকোনো জায়গা","Anywhere")].filter(Boolean) },
              { title: t("ছবি","Photographs"), to: "photos", items: [t("ছবি পরিচালনা পেজ থেকে যোগ/পরিবর্তন করুন","Add/change from photo manager") ] },
            ].map((sec) => (
              <div key={sec.title} className="rounded-xl border border-black/[0.06] bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold text-ink">{sec.title}</h2>
                  <button type="button" className="text-sm font-medium text-ink underline underline-offset-2" onClick={()=>{ const idx = screens.findIndex(s=>s.key===sec.to); if(idx>=0){ setStepIndex(idx); window.scrollTo({top:0,behavior:"smooth"}); } }}>{t("সম্পাদনা","Edit")}</button>
                </div>
                <p className="mt-2 text-sm text-muted leading-relaxed">{sec.items.filter(Boolean).join(" · ") || t("তথ্য দেওয়া হয়নি","Not provided yet")}</p>
              </div>
            ))}

            <div className="rounded-xl border border-black/10 bg-black/[0.02] p-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input id="consent" type="checkbox" className="mt-1 size-5 accent-[#080808]" checked={consent} onChange={(e)=>{ setConsent(e.target.checked); clearErr("consent"); }} />
                <span className="text-sm leading-relaxed text-ink">
                  {t("আমি নিশ্চিত করছি যে আমার দেওয়া প্রতিটি তথ্য আমার জানা অনুযায়ী সত্য এবং আমি শুভসূত্রের ব্যবহারের শর্তাবলি ও গোপনীয়তা নীতি মেনে নিচ্ছি।", "I confirm that everything I've shared is true to the best of my knowledge, and I agree to Shubhoshutro's Terms of Service and Privacy Policy.")}
                </span>
              </label>
              {errors.consent ? <p className="mt-2 text-xs font-medium text-sindoor" role="alert">{errors.consent}</p> : null}
            </div>
          </Card>
        )}
        {current.key === "verify" && (
          <Card className="p-2 sm:p-4">
            <MobileVerificationStep
              initialPhone={phone}
              showSignOut={false}
              title={t("শুভসূত্রকে নিরাপদ রাখতে আপনার মোবাইল নম্বরটি যাচাই করুন।", "One quick step to keep our community safe.")}
              description={t("আপনার মোবাইল নম্বর যাচাই হলে প্রোফাইলটি পর্যালোচনার জন্য জমা দেওয়া হবে।", "After successful verification, your profile will be submitted for review.")}
              submitLabel={t("যাচাই করুন ও প্রোফাইল জমা দিন", "Verify and submit profile")}
              onVerified={async () => { await submitProfile(); }}
            />
          </Card>
        )}
      </main>

      {!isVerify ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/[0.06] bg-mustard/95 px-4 pb-[calc(0.875rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            <Button type="button" variant="outline" onClick={() => saveDraft(false)} disabled={saving !== null} className="min-w-0">
              {saving === "draft" ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              <span className="truncate">{t("সংরক্ষণ করে পরে চালিয়ে যান", "Save & continue later")}</span>
            </Button>
            <Button type="button" onClick={goNext} disabled={saving !== null} className="ml-auto min-w-[160px]">
              {saving === "submit" ? <Loader2 className="size-4 animate-spin" /> : null}
              <span>{isReview ? (phoneVerified ? t("প্রোফাইল জমা দিন", "Submit profile") : t("যাচাইয়ে এগিয়ে যান", "Continue to verification")) : t("এগিয়ে যান", "Continue")}</span>
              {!isReview ? <ArrowRight className="size-4" /> : <Check className="size-4" />}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
