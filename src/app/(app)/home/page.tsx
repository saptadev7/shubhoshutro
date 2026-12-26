import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Bell, CheckCircle2, Compass, Inbox, MapPin, Search, Settings2, ShieldCheck, Sparkles } from "lucide-react";
import { and, count, desc, eq, gte, inArray, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { interests, locations, profilePhotos, profiles } from "@/db/schema";
import { LockedProfileCard, ProfileCard } from "@/components/app/profile-card";
import { NoticeCard, PageHeader } from "@/components/app/profile-bits";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { buttonVariants } from "@/components/ui/button";
import { confirmSettlementAction } from "@/app/actions/profile";
import { getCandidatePool, getViewer, locationLabel, toMatchProfile } from "@/lib/data/access";
import { MAX_PHOTOS_PER_PROFILE } from "@/lib/domain/constants";
import { computeCompatibility, passesVisibilityFilters } from "@/lib/domain/matching";
import type { MatchReason } from "@/lib/domain/matching";
import { calculateAge, daysAgo, formatDate, formatHeight, isOlderThanDays } from "@/lib/format";
import { getI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const RECONFIRM_WINDOW_DAYS = 90;

export default async function HomePage() {
  const viewer = await getViewer();
  const { locale, t } = await getI18n();
  if (!viewer) redirect("/onboarding");
  const { profile, prefs, location } = viewer;
  const isBn = locale === "bn";

  const db = await getDb();
  const viewerMatch = toMatchProfile(profile, prefs, location);
  const pool = await getCandidatePool({
    profileId: profile.id,
    gender: profile.gender,
    match: viewerMatch,
  });

  const scored = pool
    .map((candidate) => ({
      ...candidate,
      compatibility: computeCompatibility(viewerMatch, candidate.match),
    }))
    .sort((a, b) => b.compatibility.score - a.compatibility.score);

  // Fetch approved photo ids for the visible candidate set.
  const ids = scored.map((candidate) => candidate.profile.id);
  const photoRows =
    ids.length > 0
      ? await db
          .select({ id: profilePhotos.id, profileId: profilePhotos.profileId, isPrimary: profilePhotos.isPrimary })
          .from(profilePhotos)
          .where(and(inArray(profilePhotos.profileId, ids), eq(profilePhotos.status, "approved")))
          .orderBy(desc(profilePhotos.isPrimary), profilePhotos.sortOrder)
      : [];
  const primaryPhoto = new Map<string, string>();
  for (const row of photoRows) if (!primaryPhoto.has(row.profileId)) primaryPhoto.set(row.profileId, row.id);

  const activeLocRows = await db.select().from(locations);
  const locMap = new Map(activeLocRows.map((row) => [row.id, row]));

  const [receivedRows, thisWeekCount, ownPhotoRows] = await Promise.all([
    db
      .select({ value: count() })
      .from(interests)
      .where(and(eq(interests.receiverProfileId, profile.id), eq(interests.status, "pending"))),
    db
      .select({ value: count() })
      .from(profiles)
      .where(and(eq(profiles.status, "approved"), gte(profiles.createdAt, daysAgo(7)))),
    db
      .select({ value: count() })
      .from(profilePhotos)
      .where(and(eq(profilePhotos.profileId, profile.id), ne(profilePhotos.status, "removed"))),
  ]);

  const receivedCount = receivedRows[0]?.value ?? 0;
  const newCount = thisWeekCount[0]?.value ?? 0;
  const ownPhotoCount = ownPhotoRows[0]?.value ?? 0;

  const reasonLabel = (reason: MatchReason): string => {
    const map: Record<MatchReason, string> = {
      settlement: t.profile.reasonSettlement,
      settlementSame: t.profile.reasonSettlementSame,
      age: t.profile.reasonAge,
      education: t.profile.reasonEducation,
      profession: t.profile.reasonProfession,
      lifestyle: t.profile.reasonLifestyle,
      area: t.profile.reasonArea,
    };
    return map[reason];
  };

  const areaLabels = (areaIds: string[]) =>
    areaIds.map((id) => {
      const row = locMap.get(id);
      return row ? locationLabel(row, locale) : "";
    }).filter(Boolean);

  const toCard = (candidate: (typeof scored)[number], options?: { why?: boolean; isNew?: boolean }) => {
    const p = candidate.profile;
    const height = formatHeight(p.heightCm);
    const primaryAreas = areaLabels(p.settlementAreaIds);
    const localityLabel =
      p.livesInKolkata && candidate.location
        ? locationLabel(candidate.location, locale)
        : p.livesInKolkata
          ? t.profile.livesHere.replace("{area}", p.currentCity)
          : t.profile.livesElsewhere.replace("{city}", p.currentCity || "—");
    if (p.visibility === "restricted" && !passesVisibilityFilters(candidate.match, viewerMatch)) {
      return (
        <LockedProfileCard
          key={p.id}
          profileId={p.id}
          localityLabel={localityLabel}
          title={t.profile.restrictedTitle}
          body={t.profile.restrictedBody}
        />
      );
    }
    return (
      <ProfileCard
        key={p.id}
        profileId={p.id}
        displayName={p.displayName}
        age={calculateAge(p.dateOfBirth)}
        localityLabel={localityLabel}
        occupation={p.occupation}
        employer={p.employer}
        qualificationLabel={p.qualification ? t.enums.education[p.qualification] : height ? `${height.ft}′ ${height.inch}″` : null}
        primaryPhotoId={primaryPhoto.get(p.id) ?? null}
        areas={primaryAreas}
        why={options?.why ? candidate.compatibility.reasons.filter((r) => r !== "age").map(reasonLabel) : undefined}
        isNew={options?.isNew}
      />
    );
  };

  const recommended = scored.slice(0, 6);
  const newMembers = [...scored]
    .sort((a, b) => b.profile.createdAt.getTime() - a.profile.createdAt.getTime())
    .slice(0, 3);
  const viewerAreas = new Set([...profile.settlementAreaIds, ...prefs.preferredAreaIds]);
  const sameCityPlan = scored
    .filter((candidate) =>
      candidate.profile.settlementAreaIds.some((id) => viewerAreas.has(id)) ||
      candidate.profile.id !== profile.id && candidate.location?.zone === location?.zone,
    )
    .slice(0, 3);

  const lastConfirmed = profile.lastSettlementConfirmedAt;
  const needsReconfirm =
    profile.status === "approved" &&
    profile.visibility !== "hidden" &&
    isOlderThanDays(lastConfirmed, RECONFIRM_WINDOW_DAYS);

  const greetingName = profile.displayName.trim().split(/\s+/)[0];

  return (
    <div>
      <PageHeader
        kicker={isBn ? "আজকের প্রস্তাব" : "Today's suggestions"}
        title={t.home.greeting.replace("{name}", greetingName)}
        subtitle={
          profile.status === "approved"
            ? t.home.subtitle
            : isBn
              ? "প্রোফাইল অনুমোদনের পরেই আপনি আগ্রহ পাঠাতে ও চ্যাট করতে পারবেন। ততক্ষণ প্রস্তাবগুলো দেখে রাখুন।"
              : "Once your profile is approved you can send interests and chat. Until then, browse and keep your profile ready."
        }
        actions={
          <>
            <Link href="/discover" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <Search aria-hidden />
              {t.home.quickSearch}
            </Link>
            <Link href="/profile/edit" className={buttonVariants({ size: "sm" })}>
              {t.me.editProfile}
            </Link>
          </>
        }
      />

      {profile.status === "pending" ? (
        <NoticeCard
          tone="warning"
          icon={<ShieldCheck className="size-5 text-ink" aria-hidden />}
          title={t.home.pendingTitle}
          body={`${t.home.pendingBody} ${t.home.pendingTime}`}
          action={
            <Link href="/profile" className={buttonVariants({ variant: "dark", size: "sm" })}>
              {t.nav.myProfile}
            </Link>
          }
        />
      ) : null}
      {profile.status === "rejected" ? (
        <NoticeCard
          tone="danger"
          icon={<Bell className="size-5 text-sindoor" aria-hidden />}
          title={t.home.rejectedTitle}
          body={`${t.home.rejectedBody}${profile.rejectionReason ? ` — ${profile.rejectionReason}` : ""}`}
          action={
            <Link href="/profile/edit" className={buttonVariants({ variant: "danger", size: "sm" })}>
              {t.me.editProfile}
            </Link>
          }
        />
      ) : null}
      {profile.status === "suspended" ? (
        <NoticeCard
          tone="danger"
          icon={<ShieldCheck className="size-5 text-sindoor" aria-hidden />}
          title={t.home.suspendedTitle}
          body={t.home.suspendedBody}
          action={
            <Link href="/safety" className={buttonVariants({ variant: "outline", size: "sm" })}>
              {t.nav.safety}
            </Link>
          }
        />
      ) : null}
      {profile.status === "draft" ? (
        <NoticeCard
          tone="warning"
          icon={<Sparkles className="size-5 text-ink" aria-hidden />}
          title={t.home.welcomeCardTitle}
          body={t.home.welcomeCardBody}
          action={
            <Link href="/onboarding" className={buttonVariants({ variant: "dark", size: "sm" })}>
              {t.home.completeNow}
            </Link>
          }
        />
      ) : null}

      {profile.status === "approved" ? (
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          <Link
            href="/interests?tab=received"
            className={cn(
              "group flex min-h-[72px] items-center gap-3.5 rounded-[12px] border p-4 transition-all active:scale-[0.985]",
              receivedCount > 0 ? "border-ink bg-mustard shadow-[0_2px_0_0_#080808]" : "border-line-strong bg-shankha hover:border-ink/50",
            )}
          >
            <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-full border", receivedCount > 0 ? "border-ink bg-ink text-mustard" : "border-line bg-paper text-ink")}>
              <Inbox className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block text-xl font-bold leading-none text-ink">{receivedCount}</span>
              <span className="mt-1 block text-xs font-semibold text-ink/75">{t.home.receivedTitle}</span>
            </span>
            <ArrowRight className="ml-auto size-4 text-ink/60 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
          <div className="flex min-h-[72px] items-center gap-3.5 rounded-[12px] border border-line bg-shankha p-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink">
              <Sparkles className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block text-xl font-bold leading-none text-ink">{newCount}</span>
              <span className="mt-1 block text-xs font-medium text-muted">{isBn ? "এই সপ্তাহে নতুন সদস্য" : "New members this week"}</span>
            </span>
          </div>
          <div className="flex min-h-[72px] items-center gap-3.5 rounded-[12px] border border-line bg-shankha p-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink">
              <CheckCircle2 className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block text-sm font-bold leading-tight text-ink">
                {isBn
                  ? `প্রোফাইলের তথ্য: ${profile.completeness}%`
                  : `Profile details: ${profile.completeness}%`}
              </span>
              <span className="mt-1 block text-xs font-medium text-muted">
                {isBn
                  ? `ছবি: ${ownPhotoCount} / ${MAX_PHOTOS_PER_PROFILE}`
                  : `Photographs: ${ownPhotoCount} of ${MAX_PHOTOS_PER_PROFILE}`}
              </span>
            </span>
            <Link href={ownPhotoCount === 0 ? "/profile" : "/profile/edit"} className="ml-auto inline-flex min-h-10 items-center text-xs font-bold text-ink underline decoration-mustard decoration-2 underline-offset-4">
              {ownPhotoCount === 0 ? (isBn ? "প্রথম ছবি যোগ করুন" : "Add your first photo") : t.common.edit}
            </Link>
          </div>
        </div>
      ) : null}

      {needsReconfirm ? (
        <NoticeCard
          tone="neutral"
          icon={<MapPin className="size-5 text-sindoor" aria-hidden />}
          title={isBn ? "আপনার কলকাতা পরিকল্পনা এখনও একই আছে?" : "Is your Kolkata plan still the same?"}
          body={
            lastConfirmed
              ? `${isBn ? "শেষ নিশ্চিত করেছেন" : "Last confirmed"} ${formatDate(lastConfirmed, locale)} · ${t.profile.preferredAreas}: ${areaLabels(profile.settlementAreaIds).join(", ")}`
              : `${isBn ? "আপনার পছন্দের এলাকা" : "Your preferred areas"}: ${areaLabels(profile.settlementAreaIds).join(", ")}`
          }
          action={
            <ActionForm
              action={confirmSettlementAction}
              messages={{ settlement_confirmed: isBn ? "ধন্যবাদ — আপনার পরিকল্পনা নিশ্চিত হয়েছে।" : "Thank you — your plan is confirmed." }}
            >
              <ActionSubmit variant="dark" size="sm">
                <CheckCircle2 aria-hidden />
                {isBn ? "হ্যাঁ, একই আছে" : "Yes, still the same"}
              </ActionSubmit>
            </ActionForm>
          }
        />
      ) : null}

      <section className="mt-9">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-editorial text-2xl font-bold leading-tight text-ink">{t.home.recommendedTitle}</h2>
            <p className="mt-1 text-sm text-muted">{t.home.recommendedSub}</p>
          </div>
          <Link href="/discover" className="hidden shrink-0 items-center gap-1 text-xs font-semibold text-ink underline decoration-mustard decoration-2 underline-offset-4 sm:inline-flex">
            {t.common.viewAll}
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>

        {recommended.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {recommended.map((candidate) => toCard(candidate, { why: true }))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-line-strong bg-shankha px-6 py-12 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-line bg-paper">
              <Compass className="size-5 text-ink" aria-hidden />
            </span>
            <h3 className="mt-4 text-base font-bold text-ink">{t.home.emptyTitle}</h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">{t.home.emptyBody}</p>
            <Link href="/profile/preferences" className={buttonVariants({ size: "sm", className: "mt-5" })}>
              <Settings2 aria-hidden />
              {t.home.quickPreferences}
            </Link>
          </div>
        )}
      </section>

      {sameCityPlan.length > 0 && recommended.length > 0 ? (
        <section className="mt-12">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-sindoor">{t.landing.pillarKolkataTitle}</p>
              <h2 className="mt-1 font-editorial text-2xl font-bold leading-tight text-ink">{t.home.settlementTitle}</h2>
              <p className="mt-1 text-sm text-muted">{t.home.settlementSub}</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {sameCityPlan.map((candidate) => toCard(candidate, { why: false }))}
          </div>
        </section>
      ) : null}

      {newMembers.length > 0 && recommended.length > 0 ? (
        <section className="mt-12">
          <div className="mb-4">
            <h2 className="font-editorial text-2xl font-bold leading-tight text-ink">{t.home.newTitle}</h2>
            <p className="mt-1 text-sm text-muted">{t.home.newSub}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {newMembers.map((candidate) => (
              <ProfileCard
                key={`new-${candidate.profile.id}`}
                profileId={candidate.profile.id}
                displayName={candidate.profile.displayName}
                age={calculateAge(candidate.profile.dateOfBirth)}
                localityLabel={
                  candidate.location
                    ? locationLabel(candidate.location, locale)
                    : candidate.profile.currentCity || (isBn ? "কলকাতার বাইরে" : "Outside Kolkata")
                }
                occupation={candidate.profile.occupation}
                employer={candidate.profile.employer}
                qualificationLabel={candidate.profile.qualification ? t.enums.education[candidate.profile.qualification] : null}
                primaryPhotoId={primaryPhoto.get(candidate.profile.id) ?? null}
                areas={areaLabels(candidate.profile.settlementAreaIds)}
                isNew
              />
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-12 rounded-3xl border border-ink bg-ink p-6 text-shankha sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-8">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-mustard">{t.home.quickPrivacy}</p>
          <h2 className="mt-2 font-editorial text-xl font-bold leading-snug text-shankha sm:text-2xl">
            {isBn ? "আপনার পছন্দ, আপনার নিয়ন্ত্রণ।" : "Your preferences, your control."}
          </h2>
          <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-shankha/65">
            {isBn
              ? "কে আপনাকে খুঁজে পাবে, কে ছবি দেখবে এবং কখন প্রোফাইল বিরতি দেবেন — সবটাই আপনার হাতে।"
              : "Who can find you, who sees your photos and when you take a break — all under your control."}
          </p>
        </div>
        <div className="mt-5 flex flex-wrap gap-2 sm:mt-0 sm:shrink-0">
          <Link href="/settings/privacy" className={buttonVariants({ variant: "inverse", size: "sm" })}>
            <ShieldCheck aria-hidden />
            {t.nav.privacy}
          </Link>
          <Link href="/profile/preferences" className={buttonVariants({ variant: "outline", size: "sm", className: "border-shankha/25 text-shankha hover:border-mustard hover:bg-shankha/10" })}>
            <Settings2 aria-hidden />
            {t.nav.preferences}
          </Link>
        </div>
      </section>
    </div>
  );
}
