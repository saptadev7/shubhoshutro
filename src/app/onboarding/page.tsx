import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getActiveLocations, getViewer } from "@/lib/data/access";
import { getI18n } from "@/lib/i18n";
import { PhoneLinkForm } from "@/components/app/phone-link-form";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";

export const metadata = { title: "Create your profile" };

export default async function OnboardingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "member") redirect("/admin");

  const viewer = await getViewer();
  if (viewer && viewer.profile.status === "approved") redirect("/profile/edit");

  const locations = await getActiveLocations();
  const locationOptions = locations.map((location) => ({
    id: location.id,
    name: location.name,
    nameBn: location.nameBn,
    zone: location.zone,
  }));

  let initial = null;
  let profileId: string | null = null;
  if (viewer) {
    profileId = viewer.profile.id;
    const p = viewer.profile;
    const pref = viewer.prefs;
    initial = {
      displayName: p.displayName,
      fullName: p.fullName,
      dateOfBirth: p.dateOfBirth,
      gender: p.gender,
      heightCm: p.heightCm,
      maritalStatus: p.maritalStatus,
      community: p.community ?? "",
      caste: p.caste ?? null,
      about: p.about,
      livesInKolkata: p.livesInKolkata,
      currentLocalityId: p.currentLocalityId ?? "",
      currentCity: p.currentCity,
      currentState: p.currentState,
      currentCountry: p.currentCountry,
      currentDistrict: p.currentDistrict,
      currentNeighbourhood: p.currentNeighbourhood,
      currentPostalCode: p.currentPostalCode,
      locationConfirmed: p.locationConfirmed,
      hometownCity: p.hometownCity ?? "",
      hometownState: p.hometownState ?? "",
      hometownCountry: p.hometownCountry,
      willingToSettleInKolkata: p.willingToSettleInKolkata,
      settlementIntention: p.settlementIntention,
      settlementTimeline: p.settlementTimeline,
      settlementAreaIds: p.settlementAreaIds,
      workLocation: p.workLocation ?? "",
      openToRelocateWithinKolkata: p.openToRelocateWithinKolkata,
      qualification: p.qualification,
      institution: p.institution ?? "",
      occupation: p.occupation ?? "",
      employer: p.employer ?? "",
      employmentType: p.employmentType,
      incomeRange: p.incomeRange,
      familyType: p.familyType,
      familyIntro: p.familyIntro,
      fatherOccupation: p.fatherOccupation ?? "",
      motherOccupation: p.motherOccupation ?? "",
      siblings: p.siblings ?? "",
      familyLocation: p.familyLocation ?? "",
      diet: p.diet,
      smoking: p.smoking,
      drinking: p.drinking,
      interests: p.interests,
      lifestyle: p.lifestyle ?? "",
      religiousPractices: p.religiousPractices ?? "",
      gotra: p.gotra ?? "",
      rashi: p.rashi ?? "",
      nakshatra: p.nakshatra ?? "",
      manglikStatus: p.manglikStatus ?? null,
      birthTime: p.birthTime ?? "",
      birthPlace: p.birthPlace ?? "",
      horoscopeVisible: p.horoscopeVisible,
      preferences: {
        minAge: pref.minAge,
        maxAge: pref.maxAge,
        minHeightCm: pref.minHeightCm,
        maxHeightCm: pref.maxHeightCm,
        maritalStatuses: pref.maritalStatuses,
        educationLevels: pref.educationLevels,
        occupations: pref.occupations,
        preferredAreaIds: pref.preferredAreaIds,
        settlementRequired: pref.settlementRequired,
        dietPreferences: pref.dietPreferences,
        castePreferences: ((pref.castePreferences ?? []) as string[]) as unknown as import("@/lib/domain/constants").CastePreference[],
        communityPreferences: pref.communityPreferences,
        familyExpectations: pref.familyExpectations,
        otherExpectations: pref.otherExpectations,
      },
    };
  }

  const { locale } = await getI18n();
  const isBn = locale === "bn";

  return (
    <>
      {!user.phoneVerifiedAt ? (
        <div className="mx-auto mt-4 w-full max-w-4xl px-4 sm:px-6">
          <div className="rounded-2xl border border-ink bg-mustard-soft/60 p-4 text-sm text-ink">
            <p className="font-bold">
              {isBn
                ? "প্রোফাইল জমা দেওয়ার আগে আপনার মোবাইল নম্বর OTP দিয়ে যাচাই করা আবশ্যক।"
                : "Mobile OTP verification is required before submitting your profile for review."}
            </p>
            <p className="mt-1 text-xs text-muted">
              {isBn
                ? "আপনার নম্বর কখনও প্রোফাইলে দেখানো হয় না। নিচে থেকে এখনই যাচাই করে নিতে পারেন।"
                : "Your number is never shown publicly. You can verify it right here before finishing."}
            </p>
            <PhoneLinkForm hasPhone={Boolean(user.phone)} />
          </div>
        </div>
      ) : null}
      <OnboardingWizard
        locations={locationOptions}
        initial={initial}
        profileId={profileId}
        isResume={Boolean(viewer)}
        rejectionReason={viewer?.profile.rejectionReason ?? null}
      />
    </>
  );
}
