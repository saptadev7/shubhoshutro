import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getActiveLocations, getViewer } from "@/lib/data/access";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";

export const metadata = { title: "Create your profile" };

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  void sp; // reserved for future use

  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "member") redirect("/admin");

  const viewer = await getViewer();
  const onboardingCompleted = Boolean(viewer?.profile.onboardingCompletedAt);

  // Existing members who already finished onboarding go straight to the main app.
  if (onboardingCompleted) redirect("/home");

  // If user somehow lands here with phone verified but no profile, continue onboarding.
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
      familyMembersCount: (p as any).familyMembersCount ?? null,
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
        strictPreferences: pref.strictPreferences,
        settlementRequired: pref.settlementRequired,
        dietPreferences: pref.dietPreferences,
        castePreferences: ((pref.castePreferences ?? []) as string[]) as unknown as import("@/lib/domain/constants").CastePreference[],
        familyExpectations: pref.familyExpectations,
        otherExpectations: pref.otherExpectations,
      },
    };
  }

  return (
    <OnboardingWizard
      locations={locationOptions}
      initial={initial}
      profileId={profileId}
      isResume={Boolean(viewer)}
      rejectionReason={viewer?.profile.rejectionReason ?? null}
      afterSaveHref="/home"
      phone={user.phone}
      phoneVerified={Boolean(user.phoneVerifiedAt)}
    />
  );
}
