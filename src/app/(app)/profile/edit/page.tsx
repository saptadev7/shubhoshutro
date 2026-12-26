import { redirect } from "next/navigation";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { getActiveLocations, requireViewer } from "@/lib/data/access";

export const metadata = { title: "Edit profile" };

export default async function EditProfilePage() {
  const viewer = await requireViewer();
  if (viewer.profile.status === "suspended") redirect("/profile");

  const locations = await getActiveLocations();
  const locationOptions = locations.map((location) => ({
    id: location.id,
    name: location.name,
    nameBn: location.nameBn,
    zone: location.zone,
  }));

  const p = viewer.profile;
  const pref = viewer.prefs;
  const initial = {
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

  return (
    <OnboardingWizard
      locations={locationOptions}
      initial={initial}
      profileId={p.id}
      isResume
      embedded
      afterSaveHref="/profile"
      rejectionReason={p.rejectionReason}
    />
  );
}
