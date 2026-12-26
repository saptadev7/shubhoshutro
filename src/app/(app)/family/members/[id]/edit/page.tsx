import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, ShieldCheck, UsersRound } from "lucide-react";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { NoticeCard } from "@/components/app/profile-bits";
import { buttonVariants } from "@/components/ui/button";
import { getActiveLocations, getProfileAccess } from "@/lib/data/access";
import { getSessionUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n";

export const metadata = { title: "Help edit profile" };

export default async function ManageEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { id } = await params;
  const { saved } = await searchParams;
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const access = await getProfileAccess(user.id, id);
  if (!access || access.isOwner) notFound();
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";

  const back = (
    <Link href="/family" className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
      <ArrowLeft className="size-3.5" aria-hidden />
      {t.family.title}
    </Link>
  );

  if (!access.permissions.includes("edit_profile")) {
    return (
      <div className="mx-auto max-w-lg">
        {back}
        <NoticeCard
          tone="warning"
          icon={<ShieldCheck className="size-5 text-ink" aria-hidden />}
          title={isBn ? "এই প্রোফাইল সম্পাদনার অনুমতি নেই" : "You do not have permission to edit this profile"}
          body={
            isBn
              ? "প্রোফাইলের মালিক আপনাকে শুধু তালিকা দেখার অনুমতি দিয়েছেন। সম্পাদনার জন্য নতুন আমন্ত্রণ কোড চান।"
              : "The profile owner has given you shortlist access only. Ask them for a new invite code if you need to edit."
          }
          action={
            <Link href="/family" className={buttonVariants({ size: "sm" })}>
              {t.family.title}
            </Link>
          }
        />
      </div>
    );
  }

  const locations = await getActiveLocations();
  const locationOptions = locations.map((location) => ({
    id: location.id,
    name: location.name,
    nameBn: location.nameBn,
    zone: location.zone,
  }));

  const p = access.profile;
  const pref = access.prefs;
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
      strictPreferences: pref.strictPreferences ?? false,
      settlementRequired: pref.settlementRequired,
      dietPreferences: pref.dietPreferences,
      castePreferences: ((pref.castePreferences ?? []) as string[]) as unknown as import("@/lib/domain/constants").CastePreference[],
      familyExpectations: pref.familyExpectations,
      otherExpectations: pref.otherExpectations,
    },
  };

  return (
    <div className="mx-auto max-w-5xl">
      {back}

      {saved ? (
        <div className="mb-4">
          <NoticeCard
            tone="success"
            icon={<CheckCircle2 className="size-5 text-moss" aria-hidden />}
            title={
              isBn
                ? `${p.displayName}-এর প্রোফাইলে পরিবর্তন সংরক্ষিত হয়েছে।`
                : `Changes to ${p.displayName}'s profile were saved.`
            }
          />
        </div>
      ) : null}

      <div className="mb-5 flex flex-col gap-3 rounded-3xl border border-ink bg-ink p-5 text-shankha sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <UsersRound className="mt-0.5 size-5 shrink-0 text-mustard" aria-hidden />
          <div>
            <p className="font-editorial text-lg font-bold leading-snug">
              {isBn
                ? `আপনি ${p.displayName}-এর প্রোফাইল পরিচালনায় সাহায্য করছেন`
                : `You are helping manage ${p.displayName}'s profile`}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-shankha/70">{t.family.ownerOnlyNote}</p>
          </div>
        </div>
        {access.permissions.includes("shortlist") ? (
          <Link
            href={`/family/members/${p.id}/shortlist`}
            className={buttonVariants({ variant: "inverse", size: "sm", className: "shrink-0" })}
          >
            {t.nav.shortlist}
          </Link>
        ) : null}
      </div>

      {p.status === "suspended" ? (
        <div className="mb-5">
          <NoticeCard
            tone="danger"
            title={t.me.statusNoticeSuspended}
            body={
              isBn
                ? "প্রোফাইল স্থগিত থাকা অবস্থায় সাধারণ সদস্যদের কাছে দেখা যাবে না। সম্পাদনা সংরক্ষণ করা গেলেও এটি পুনর্বহাল না হওয়া পর্যন্ত প্রকাশিত হবে না।"
                : "A suspended profile is not visible to members. Edits can be saved, but the profile stays hidden until it is restored."
            }
          />
        </div>
      ) : null}

      <OnboardingWizard
        locations={locationOptions}
        initial={initial}
        profileId={p.id}
        isResume
        embedded
        rejectionReason={p.status === "rejected" ? p.rejectionReason : null}
        afterSaveHref={`/family/members/${p.id}/edit?saved=1`}
      />
    </div>
  );
}
