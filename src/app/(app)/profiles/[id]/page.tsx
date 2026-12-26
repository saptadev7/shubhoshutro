import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Bookmark,
  BookmarkCheck,
  Briefcase,
  CalendarDays,
  Check,
  Clock,
  EyeOff,
  GraduationCap,
  Home,
  Info,
  MapPin,
  MessageCircle,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { and, asc, desc, eq, or } from "drizzle-orm";
import { getDb } from "@/db";
import {
  blocks,
  connections,
  conversations,
  hiddenProfiles,
  interests,
  profilePhotos,
  profilePreferences,
  profileViews,
  profiles,
  shortlists,
  users,
  verifications,
} from "@/db/schema";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { InterestDialog } from "@/components/app/interest-dialog";
import { ReportDialog } from "@/components/app/report-dialog";
import { LockedPhotoPanel, PhotoGallery } from "@/components/app/photo-gallery";
import { EmptyState, TrustPills } from "@/components/app/profile-bits";
import {
  acceptInterestAction,
  declineInterestAction,
  hideProfileAction,
  blockProfileAction,
  toggleShortlistAction,
  withdrawInterestAction,
} from "@/app/actions/interests";
import { getAllLocations, getViewer, locationLabel, toMatchProfile, viewerDiscoveryParty } from "@/lib/data/access";
import { computeCompatibility, passesVisibilityFilters, type MatchReason } from "@/lib/domain/matching";
import { isIdentityVerified, canDiscover } from "@/lib/domain/verification";
import { calculateAge, formatDate, formatHeight } from "@/lib/format";
import { getI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export default async function ProfileDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect("/onboarding");
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";

  const db = await getDb();
  const targetRows = await db.select().from(profiles).where(eq(profiles.id, id)).limit(1);
  const target = targetRows[0];
  if (!target) notFound();

  const isOwn = target.userId === viewer.user.id;
  const isStaff = viewer.user.role === "admin" || viewer.user.role === "moderator";

  const targetUserRows = await db
    .select({
      phoneVerifiedAt: users.phoneVerifiedAt,
      identityVerificationStatus: users.identityVerificationStatus,
      aadhaarVerifiedAt: users.aadhaarVerifiedAt,
    })
    .from(users)
    .where(eq(users.id, target.userId))
    .limit(1);
  const targetUser = targetUserRows[0];
  const targetIdentityVerified = isIdentityVerified({
    identityVerificationStatus: targetUser?.identityVerificationStatus,
    aadhaarVerifiedAt: targetUser?.aadhaarVerifiedAt,
  });

  const unavailable = (
    <div className="mx-auto max-w-lg py-10">
      <EmptyState
        icon={<UserRound className="size-5" aria-hidden />}
        title={t.profile.unavailableTitle}
        body={t.profile.unavailableBody}
        action={
          <Link href="/discover" className={buttonVariants({ size: "sm" })}>
            {t.nav.search}
          </Link>
        }
      />
    </div>
  );

  // Direct-link access gate for non-owners, non-staff: intrinsic profile state,
  // the two-way audience rule, and block/hide relationships.
  if (!isOwn && !isStaff) {
    if (
      target.status !== "approved" ||
      target.visibility === "hidden" ||
      target.availability !== "actively_looking"
    ) {
      return unavailable;
    }
    // Two-way audience rule: an explicit audience choice on either side can hide this profile.
    const audienceAllowed = canDiscover(
      viewerDiscoveryParty(viewer),
      {
        audience: target.discoveryAudience ?? "undecided",
        verified: targetIdentityVerified,
      },
    );
    if (!audienceAllowed) return unavailable;
    const [blockRows, hiddenRows] = await Promise.all([
      db
        .select({ blockerProfileId: blocks.blockerProfileId })
        .from(blocks)
        .where(
          or(
            and(eq(blocks.blockerProfileId, viewer.profile.id), eq(blocks.blockedProfileId, target.id)),
            and(eq(blocks.blockerProfileId, target.id), eq(blocks.blockedProfileId, viewer.profile.id)),
          ),
        )
        .limit(1),
      db
        .select({ profileId: hiddenProfiles.profileId })
        .from(hiddenProfiles)
        .where(
          or(
            and(eq(hiddenProfiles.profileId, viewer.profile.id), eq(hiddenProfiles.hiddenProfileId, target.id)),
            and(eq(hiddenProfiles.profileId, target.id), eq(hiddenProfiles.hiddenProfileId, viewer.profile.id)),
          ),
        )
        .limit(1),
    ]);
    if (blockRows.length > 0 || hiddenRows.length > 0) return unavailable;
  }

  const [targetPrefsRows, allLocations] = await Promise.all([
    db.select().from(profilePreferences).where(eq(profilePreferences.profileId, target.id)).limit(1),
    getAllLocations(),
  ]);
  const targetPrefs = targetPrefsRows[0];
  if (!targetPrefs) return unavailable;
  const locMap = new Map(allLocations.map((row) => [row.id, row]));
  const targetLocation = target.currentLocalityId ? locMap.get(target.currentLocalityId) ?? null : null;

  const viewerMatch = toMatchProfile(viewer.profile, viewer.prefs, viewer.location);
  const targetMatch = toMatchProfile(target, targetPrefs, targetLocation);

  const restricted =
    !isOwn && target.visibility === "restricted" && !passesVisibilityFilters(targetMatch, viewerMatch);

  if (restricted) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <EmptyState
          icon={<ShieldAlert className="size-5" aria-hidden />}
          title={t.profile.restrictedTitle}
          body={t.profile.restrictedBody}
          action={
            <Link href="/discover" className={buttonVariants({ size: "sm" })}>
              {t.nav.search}
            </Link>
          }
        />
      </div>
    );
  }

  // Relationship state
  const [connectionRows, interestRows, shortlistRows, photoRows] = await Promise.all([
    isOwn
      ? Promise.resolve([])
      : db
          .select({ id: connections.id, status: connections.status })
          .from(connections)
          .where(
            and(
              eq(connections.status, "active"),
              or(
                and(eq(connections.profileAId, viewer.profile.id), eq(connections.profileBId, target.id)),
                and(eq(connections.profileAId, target.id), eq(connections.profileBId, viewer.profile.id)),
              ),
            ),
          )
          .limit(1),
    isOwn
      ? Promise.resolve([])
      : db
          .select()
          .from(interests)
          .where(
            or(
              and(eq(interests.senderProfileId, viewer.profile.id), eq(interests.receiverProfileId, target.id)),
              and(eq(interests.senderProfileId, target.id), eq(interests.receiverProfileId, viewer.profile.id)),
            ),
          ),
    db
      .select({ targetProfileId: shortlists.targetProfileId })
      .from(shortlists)
      .where(and(eq(shortlists.profileId, viewer.profile.id), eq(shortlists.targetProfileId, target.id)))
      .limit(1),
    db
      .select({ id: profilePhotos.id, isPrimary: profilePhotos.isPrimary })
      .from(profilePhotos)
      .where(and(eq(profilePhotos.profileId, target.id), eq(profilePhotos.status, "approved")))
      .orderBy(desc(profilePhotos.isPrimary), asc(profilePhotos.sortOrder)),
    db
      .select({ type: verifications.type })
      .from(verifications)
      .where(and(eq(verifications.profileId, target.id), eq(verifications.status, "approved"))),
  ]);

  if (!isOwn && !isStaff) {
    const now = new Date();
    await db
      .insert(profileViews)
      .values({ viewerProfileId: viewer.profile.id, targetProfileId: target.id, viewedAt: now })
      .onConflictDoUpdate({
        target: [profileViews.viewerProfileId, profileViews.targetProfileId],
        set: { viewedAt: now },
      });
  }

  const activeConnection = connectionRows[0] ?? null;
  const isShortlisted = shortlistRows.length > 0;

  let conversationId: string | null = null;
  if (activeConnection) {
    const convRows = await db
      .select({ id: conversations.id })
      .from(conversations)
      .where(eq(conversations.connectionId, activeConnection.id))
      .limit(1);
    conversationId = convRows[0]?.id ?? null;
  }

  const outgoing = interestRows.find((row) => row.senderProfileId === viewer.profile.id) ?? null;
  const incoming = interestRows.find((row) => row.senderProfileId === target.id) ?? null;

  // Photos allowed by the target's photo privacy
  const canSeePhotos =
    isOwn ||
    isStaff ||
    target.photoVisibility === "all" ||
    (target.photoVisibility === "connections" && Boolean(activeConnection) && Boolean(conversationId));
  const photoIds = canSeePhotos ? photoRows.map((row) => row.id) : [];
  const photoCountForTrust = canSeePhotos ? photoIds.length : 0;

  const compatibility = isOwn ? null : computeCompatibility(viewerMatch, targetMatch);
  const reasonLabel = (reason: MatchReason): string =>
    ({
      settlement: t.profile.reasonSettlement,
      settlementSame: t.profile.reasonSettlementSame,
      age: t.profile.reasonAge,
      education: t.profile.reasonEducation,
      profession: t.profile.reasonProfession,
      lifestyle: t.profile.reasonLifestyle,
      area: t.profile.reasonArea,
    })[reason];

  const age = calculateAge(target.dateOfBirth);
  const height = formatHeight(target.heightCm);
  const locLabel = (areaId: string) => {
    const row = locMap.get(areaId);
    return row ? locationLabel(row, locale) : "";
  };
  const settlementAreas = target.settlementAreaIds.map(locLabel).filter(Boolean);
  const preferredAreas = targetPrefs.preferredAreaIds.map(locLabel).filter(Boolean);

  const livesLine =
    target.livesInKolkata && targetLocation
      ? t.profile.livesHere.replace("{area}", locationLabel(targetLocation, locale))
      : target.livesInKolkata
        ? t.profile.livesHere.replace("{area}", target.currentCity || (isBn ? "কলকাতা" : "Kolkata"))
        : t.profile.livesElsewhere.replace("{city}", target.currentCity || "—");

  const canSendInterest =
    !isOwn && viewer.profile.status === "approved" && viewer.profile.visibility !== "hidden";

  const acceptanceMessages = {
    interest_accepted: t.interests.acceptedNotice,
    interest_declined: t.interests.declinedNotice,
    interest_withdrawn: t.interests.withdrawnNotice,
    shortlisted: isBn ? "শর্টলিস্টে যোগ করা হয়েছে।" : "Added to your shortlist.",
    unshortlisted: isBn ? "শর্টলিস্ট থেকে সরানো হয়েছে।" : "Removed from your shortlist.",
    not_pending: isBn ? "এই আগ্রহটি আর অপেক্ষমাণ নেই।" : "This interest is no longer pending.",
    profile_not_approved: isBn
      ? "প্রোফাইল অনুমোদনের পরেই এটি করা যাবে।"
      : "This becomes available once your profile is approved.",
  };

  return (
    <div>
      <Link
        href="/discover"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        {t.nav.search}
      </Link>

      {isOwn ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-mustard-soft/50 px-4 py-3 text-sm">
          <span className="flex items-center gap-2 font-medium text-ink">
            <Info className="size-4 shrink-0" aria-hidden />
            {t.profile.ownProfile}
            {target.status !== "approved" ? (
              <Badge tone="mustard">{t.enums.profileStatus[target.status]}</Badge>
            ) : null}
          </span>
          <Link href="/profile/edit" className={buttonVariants({ variant: "dark", size: "xs" })}>
            <Pencil aria-hidden />
            {t.me.editProfile}
          </Link>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)] xl:gap-8">
        {/* Left column: photos + actions */}
        <div className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          {canSeePhotos ? (
            <PhotoGallery name={target.displayName} photoIds={photoIds} noPhotoNote={t.profile.noPhotoNote} />
          ) : (
            <LockedPhotoPanel
              name={target.displayName}
              title={target.photoVisibility === "hidden" ? t.privacy.photosHidden : t.privacy.photosConnections}
              body={
                target.photoVisibility === "connections"
                  ? isBn
                    ? "পারস্পরিক সম্মতি তৈরি হলে এই সদস্যের ছবি দেখতে পাবেন।"
                    : "You will be able to see this member's photos once you are mutually connected."
                  : isBn
                    ? "এই সদস্য তাঁর ছবি সবার থেকে গোপন রেখেছেন।"
                    : "This member has chosen to keep their photos hidden."
              }
            />
          )}

          {!isOwn ? (
            <Card className="space-y-2.5 p-4">
              {conversationId ? (
                <Link href={`/messages/${conversationId}`} className={buttonVariants({ className: "w-full" })}>
                  <MessageCircle aria-hidden />
                  {t.profile.openChat}
                </Link>
              ) : incoming?.status === "pending" ? (
                <>
                  <p className="text-xs font-semibold text-muted">{t.profile.interestIncoming}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <ActionForm action={acceptInterestAction} messages={acceptanceMessages}>
                      <input type="hidden" name="interestId" value={incoming.id} />
                      <ActionSubmit className="w-full">
                        <Check aria-hidden />
                        {t.profile.accept}
                      </ActionSubmit>
                    </ActionForm>
                    <ActionForm action={declineInterestAction} messages={acceptanceMessages}>
                      <input type="hidden" name="interestId" value={incoming.id} />
                      <ActionSubmit variant="outline" className="w-full">
                        <X aria-hidden />
                        {t.profile.decline}
                      </ActionSubmit>
                    </ActionForm>
                  </div>
                </>
              ) : outgoing?.status === "pending" ? (
                <>
                  <Button type="button" variant="secondary" className="w-full" disabled>
                    <Clock aria-hidden />
                    {t.profile.interestPending}
                  </Button>
                  <ActionForm action={withdrawInterestAction} messages={acceptanceMessages}>
                    <input type="hidden" name="interestId" value={outgoing.id} />
                    <ActionSubmit variant="ghost" className="w-full">
                      {t.profile.withdraw}
                    </ActionSubmit>
                  </ActionForm>
                </>
              ) : outgoing?.status === "declined" ? (
                <Button type="button" variant="secondary" className="w-full" disabled>
                  <X aria-hidden />
                  {t.profile.interestDeclined}
                </Button>
              ) : !canSendInterest ? (
                <p className="rounded-xl border border-line bg-paper px-3.5 py-3 text-xs leading-relaxed text-muted">
                  {t.home.pendingApprovalForYou}
                </p>
              ) : (
                <InterestDialog
                  targetProfileId={target.id}
                  targetName={target.displayName}
                  triggerClassName="w-full"
                />
              )}

              <ActionForm
                action={toggleShortlistAction}
                messages={acceptanceMessages}
                errorToast
              >
                <input type="hidden" name="targetProfileId" value={target.id} />
                <ActionSubmit variant={isShortlisted ? "secondary" : "outline"} className="w-full">
                  {isShortlisted ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}
                  {isShortlisted ? t.profile.shortlisted : t.profile.shortlist}
                </ActionSubmit>
              </ActionForm>
            </Card>
          ) : null}

          {!isOwn ? (
            <div className="rounded-2xl border border-line bg-shankha p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                {isBn ? "নিরাপত্তা" : "Safety"}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <ReportDialog targetProfileId={target.id} targetName={target.displayName} />
                <ActionForm action={hideProfileAction}>
                  <input type="hidden" name="targetProfileId" value={target.id} />
                  <ActionSubmit variant="ghost" size="sm">
                    <EyeOff aria-hidden />
                    {t.profile.hide}
                  </ActionSubmit>
                </ActionForm>
                <ActionForm action={blockProfileAction}>
                  <input type="hidden" name="targetProfileId" value={target.id} />
                  <ConfirmSubmit variant="ghost" size="sm" message={t.profile.blockConfirm} className="text-sindoor hover:bg-sindoor-soft">
                    <ShieldAlert aria-hidden />
                    {t.profile.block}
                  </ConfirmSubmit>
                </ActionForm>
              </div>
              <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
                {isBn
                  ? "টাকা, OTP বা ব্যাংক তথ্য কখনও চাইবেন না। প্রথম সাক্ষাৎ নিরাপদ, প্রকাশ্য স্থানে করুন।"
                  : "Never share money, OTPs or bank details. Meet first in a safe, public place."}
              </p>
            </div>
          ) : null}
        </div>

        {/* Right column: profile */}
        <div className="min-w-0 space-y-4">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="font-editorial text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl">
                  {target.displayName}
                  <span className="ml-2 font-sans text-2xl font-medium text-muted">{age}</span>
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="size-4 shrink-0" aria-hidden />
                    {livesLine}
                  </span>
                  {targetLocation ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Home className="size-4 shrink-0" aria-hidden />
                      {t.enums.zone[targetLocation.zone as keyof typeof t.enums.zone]}
                    </span>
                  ) : null}
                </div>
              </div>
              {target.status === "approved" ? (
                <Badge tone="moss" className="shrink-0">
                  <BadgeCheck className="size-3.5" aria-hidden />
                  {t.profile.completed}
                </Badge>
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-xs">
              <TrustPills
                phoneVerified={Boolean(targetUser?.phoneVerifiedAt)}
                photoReviewed={photoCountForTrust > 0}
              />
              {targetIdentityVerified ? (
                <Badge tone="moss" className="shrink-0">
                  <BadgeCheck className="size-3.5" aria-hidden />
                  {isBn ? "পরিচয় আধার-যাচাইকৃত" : "Identity verified (Aadhaar)"}
                </Badge>
              ) : null}
              <span className="ml-auto inline-flex items-center gap-1 text-muted">
                <CalendarDays className="size-3.5" aria-hidden />
                {t.profile.memberSince.replace("{date}", formatDate(target.createdAt, locale, { month: "short", year: "numeric" }))}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {target.maritalStatus ? <Badge>{t.enums.marital[target.maritalStatus]}</Badge> : null}
              {height ? (
                <Badge>
                  {height.ft}′ {height.inch}″
                </Badge>
              ) : null}
              {target.qualification ? <Badge>{t.enums.education[target.qualification]}</Badge> : null}
              {target.diet ? <Badge>{t.enums.diet[target.diet]}</Badge> : null}
              {target.community ? <Badge>{target.community}</Badge> : null}
            </div>
          </Card>

          {/* Kolkata settlement — the core differentiator, placed first */}
          <Card className="overflow-hidden">
            <div className="flex items-center gap-2 border-b border-line bg-ink px-5 py-3 text-shankha">
              <MapPin className="size-4 text-mustard" aria-hidden />
              <h2 className="font-editorial text-lg font-bold">{t.profile.kolkataTitle}</h2>
            </div>
            <div className="space-y-4 p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-line bg-paper/60 p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                    {isBn ? "বর্তমান অবস্থান" : "Currently living"}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-ink">{livesLine}</p>
                  {target.workLocation ? (
                    <p className="mt-1 text-xs text-muted">{t.profile.workLocation.replace("{place}", target.workLocation)}</p>
                  ) : null}
                </div>
                <div className="rounded-2xl border border-line bg-paper/60 p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                    {t.profile.timeline}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-ink">
                    {t.enums.timeline[target.settlementTimeline]}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {target.willingToSettleInKolkata ? t.profile.wantsKolkata : t.profile.notWillingRelocate}
                  </p>
                </div>
              </div>

              {settlementAreas.length > 0 ? (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                    {t.profile.preferredAreas}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {settlementAreas.map((area) => (
                      <span
                        key={area}
                        className="inline-flex items-center gap-1 rounded-full border border-ink/15 bg-mustard-soft px-3 py-1.5 text-xs font-semibold text-ink"
                      >
                        <MapPin className="size-3" aria-hidden />
                        {area}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              <p className="text-xs leading-relaxed text-muted">
                {target.openToRelocateWithinKolkata ? t.profile.openToRelocate : t.profile.notOpenToRelocate}
                {target.lastSettlementConfirmedAt
                  ? ` · ${isBn ? "শেষ নিশ্চিত" : "Last confirmed"} ${formatDate(target.lastSettlementConfirmedAt, locale)}`
                  : ""}
              </p>
            </div>
          </Card>

          {!isOwn && target.about && target.about.trim().length > 0 ? (
            <Card className="p-5">
              <h2 className="font-editorial text-lg font-bold text-ink">{t.profile.aboutTitle}</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-7 text-ink/80">{target.about}</p>
              {target.about.trim().length < 60 ? (
                <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
                  <Info className="size-3.5 shrink-0" aria-hidden />
                  {t.profile.reportAttention}
                </p>
              ) : null}
            </Card>
          ) : null}

          {compatibility && compatibility.reasons.length > 0 ? (
            <Card className="border-moss/25 bg-moss-soft/50 p-5">
              <h2 className="flex items-center gap-2 font-editorial text-lg font-bold text-ink">
                <Sparkles className="size-4.5 text-moss" aria-hidden />
                {t.profile.whyTitle}
              </h2>
              <ul className="mt-2.5 space-y-1.5">
                {compatibility.reasons.map((reason) => (
                  <li key={reason} className="flex items-start gap-2 text-sm leading-relaxed text-ink/85">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-moss" strokeWidth={3} aria-hidden />
                    {reasonLabel(reason)}
                  </li>
                ))}
              </ul>
              <p className="mt-2.5 text-[11px] leading-relaxed text-muted">{t.profile.whySub}</p>
            </Card>
          ) : null}

          {/* Education & career */}
          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-editorial text-lg font-bold text-ink">
              <Briefcase className="size-4.5 text-sindoor" aria-hidden />
              {t.profile.educationTitle}
            </h2>
            <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
              <DetailRow
                icon={<GraduationCap className="size-4" aria-hidden />}
                label={t.fields.qualification}
                value={
                  target.qualification
                    ? `${t.enums.education[target.qualification]}${target.institution ? ` · ${target.institution}` : ""}`
                    : null
                }
                fallback={t.common.notProvided}
              />
              <DetailRow
                icon={<Briefcase className="size-4" aria-hidden />}
                label={t.fields.occupation}
                value={
                  target.occupation
                    ? target.employer
                      ? t.profile.occupationAt
                          .replace("{occupation}", target.occupation)
                          .replace("{employer}", target.employer)
                      : target.occupation
                    : null
                }
                fallback={t.common.notProvided}
              />
              {target.employmentType ? (
                <DetailRow label={t.fields.employmentType} value={t.enums.employment[target.employmentType]} />
              ) : null}
              {target.incomeRange && target.incomeRange !== "prefer_not_to_say" ? (
                <DetailRow label={t.fields.incomeRange} value={t.enums.income[target.incomeRange]} />
              ) : null}
            </dl>
          </Card>

          {/* Family */}
          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-editorial text-lg font-bold text-ink">
              <Users className="size-4.5 text-sindoor" aria-hidden />
              {t.profile.familyTitle}
            </h2>
            {target.familyType ? (
              <p className="mt-2 text-sm font-semibold text-ink">{t.enums.familyType[target.familyType]}</p>
            ) : null}
            <p className="mt-2 whitespace-pre-line text-sm leading-7 text-ink/80">
              {target.familyIntro || t.profile.familyIntroFallback}
            </p>
            <dl className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
              {target.fatherOccupation ? (
                <DetailRow label={t.fields.fatherOccupation} value={target.fatherOccupation} />
              ) : null}
              {target.motherOccupation ? (
                <DetailRow label={t.fields.motherOccupation} value={target.motherOccupation} />
              ) : null}
              {target.siblings ? <DetailRow label={t.fields.siblings} value={target.siblings} /> : null}
              {target.familyLocation ? (
                <DetailRow label={t.fields.familyLocation} value={target.familyLocation} />
              ) : null}
            </dl>
          </Card>

          {/* Lifestyle & interests */}
          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-editorial text-lg font-bold text-ink">
              <Sparkles className="size-4.5 text-sindoor" aria-hidden />
              {t.profile.lifestyleTitle}
            </h2>
            <dl className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-3">
              <DetailRow label={t.fields.diet} value={target.diet ? t.enums.diet[target.diet] : null} fallback="—" />
              <DetailRow label={t.fields.smoking} value={target.smoking ? t.enums.habit[target.smoking] : null} fallback="—" />
              <DetailRow label={t.fields.drinking} value={t.enums.habit[target.drinking]} />
            </dl>
            {target.interests.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {target.interests.map((interest) => (
                  <span
                    key={interest}
                    className="rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink"
                  >
                    {interest}
                  </span>
                ))}
              </div>
            ) : null}
            {target.lifestyle ? (
              <p className="mt-4 whitespace-pre-line text-sm leading-7 text-ink/80">{target.lifestyle}</p>
            ) : null}
            {target.religiousPractices ? (
              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-ink/80">{target.religiousPractices}</p>
            ) : null}
          </Card>

          {(target.horoscopeVisible || isOwn) &&
          (target.gotra || target.rashi || target.nakshatra || target.manglikStatus || target.birthTime || target.birthPlace) ? (
            <Card className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-editorial text-lg font-bold text-ink">
                  {isBn ? "জ্যোতিষ ও জন্ম তথ্য" : "Horoscope & Birth Details"}
                </h2>
                {!target.horoscopeVisible ? (
                  <Badge className="text-[10px]">
                    {isBn ? "শুধু আপনার জন্য দৃশ্যমান" : "Private (only visible to you)"}
                  </Badge>
                ) : null}
              </div>
              {!isOwn &&
              (viewer.profile.gotra ||
                viewer.profile.rashi ||
                viewer.profile.nakshatra ||
                viewer.profile.manglikStatus ||
                viewer.profile.birthTime ||
                viewer.profile.birthPlace) ? (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-line text-[11px] font-bold uppercase tracking-wide text-muted">
                        <th className="py-2 pr-3">{isBn ? "বিষয়" : "Detail"}</th>
                        <th className="py-2 pr-3">{target.displayName}</th>
                        <th className="py-2">{isBn ? "আপনার তথ্য" : "Yours"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {(target.gotra || viewer.profile.gotra) ? (
                        <tr>
                          <td className="py-2.5 pr-3 text-xs font-medium text-muted">{isBn ? "গোত্র" : "Gotra"}</td>
                          <td className="py-2.5 pr-3 font-medium text-ink">{target.gotra || "—"}</td>
                          <td className="py-2.5 text-muted">{viewer.profile.gotra || "—"}</td>
                        </tr>
                      ) : null}
                      {(target.rashi || viewer.profile.rashi) ? (
                        <tr>
                          <td className="py-2.5 pr-3 text-xs font-medium text-muted">{isBn ? "রাশি" : "Rashi"}</td>
                          <td className="py-2.5 pr-3 font-medium text-ink">{target.rashi || "—"}</td>
                          <td className="py-2.5 text-muted">{viewer.profile.rashi || "—"}</td>
                        </tr>
                      ) : null}
                      {(target.nakshatra || viewer.profile.nakshatra) ? (
                        <tr>
                          <td className="py-2.5 pr-3 text-xs font-medium text-muted">{isBn ? "নক্ষত্র" : "Nakshatra"}</td>
                          <td className="py-2.5 pr-3 font-medium text-ink">{target.nakshatra || "—"}</td>
                          <td className="py-2.5 text-muted">{viewer.profile.nakshatra || "—"}</td>
                        </tr>
                      ) : null}
                      {(target.manglikStatus || viewer.profile.manglikStatus) ? (
                        <tr>
                          <td className="py-2.5 pr-3 text-xs font-medium text-muted">{isBn ? "মাঙ্গলিক" : "Manglik"}</td>
                          <td className="py-2.5 pr-3 font-medium text-ink">{target.manglikStatus ? target.manglikStatus.replace(/_/g, " ") : "—"}</td>
                          <td className="py-2.5 text-muted">{viewer.profile.manglikStatus ? viewer.profile.manglikStatus.replace(/_/g, " ") : "—"}</td>
                        </tr>
                      ) : null}
                      {(target.birthTime || viewer.profile.birthTime) ? (
                        <tr>
                          <td className="py-2.5 pr-3 text-xs font-medium text-muted">{isBn ? "জন্ম সময়" : "Birth time"}</td>
                          <td className="py-2.5 pr-3 font-medium text-ink">{target.birthTime || "—"}</td>
                          <td className="py-2.5 text-muted">{viewer.profile.birthTime || "—"}</td>
                        </tr>
                      ) : null}
                      {(target.birthPlace || viewer.profile.birthPlace) ? (
                        <tr>
                          <td className="py-2.5 pr-3 text-xs font-medium text-muted">{isBn ? "জন্মস্থান" : "Birth place"}</td>
                          <td className="py-2.5 pr-3 font-medium text-ink">{target.birthPlace || "—"}</td>
                          <td className="py-2.5 text-muted">{viewer.profile.birthPlace || "—"}</td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              ) : (
                <dl className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                  {target.gotra ? <DetailRow label={isBn ? "গোত্র" : "Gotra"} value={target.gotra} /> : null}
                  {target.rashi ? <DetailRow label={isBn ? "রাশি" : "Rashi"} value={target.rashi} /> : null}
                  {target.nakshatra ? <DetailRow label={isBn ? "নক্ষত্র" : "Nakshatra"} value={target.nakshatra} /> : null}
                  {target.manglikStatus ? (
                    <DetailRow label={isBn ? "মাঙ্গলিক অবস্থা" : "Manglik status"} value={target.manglikStatus.replace(/_/g, " ")} />
                  ) : null}
                  {target.birthTime ? <DetailRow label={isBn ? "জন্ম সময়" : "Birth time"} value={target.birthTime} /> : null}
                  {target.birthPlace ? <DetailRow label={isBn ? "জন্মস্থান" : "Birth place"} value={target.birthPlace} /> : null}
                </dl>
              )}
            </Card>
          ) : null}

          {/* Stated partner preferences */}
          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-editorial text-lg font-bold text-ink">
              <ShieldCheck className="size-4.5 text-sindoor" aria-hidden />
              {t.profile.preferencesTitle}
            </h2>
            <p className="mt-1 text-xs text-muted">{t.profile.partnerPrefsNote}</p>
            <dl className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
              <DetailRow
                label={t.search.ageRange}
                value={`${targetPrefs.minAge}–${targetPrefs.maxAge} ${t.common.years}`}
              />
              <DetailRow
                label={t.fields.maritalStatuses}
                value={targetPrefs.maritalStatuses.map((status) => t.enums.marital[status]).join(", ")}
              />
              {targetPrefs.educationLevels.length > 0 ? (
                <DetailRow
                  label={t.fields.educationLevels}
                  value={targetPrefs.educationLevels.map((level) => t.enums.education[level]).join(", ")}
                />
              ) : null}
              {preferredAreas.length > 0 ? (
                <DetailRow label={t.fields.preferredAreaIds} value={preferredAreas.join(", ")} />
              ) : null}
              {targetPrefs.familyExpectations ? (
                <DetailRow label={t.fields.familyExpectations} value={targetPrefs.familyExpectations} />
              ) : null}
              {targetPrefs.otherExpectations ? (
                <DetailRow label={t.fields.otherExpectations} value={targetPrefs.otherExpectations} />
              ) : null}
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}

function DetailRow({
  label,
  value,
  fallback,
  icon,
}: {
  label: string;
  value: string | null | undefined;
  fallback?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
        {icon}
        {label}
      </dt>
      <dd className={cn("mt-0.5 text-sm leading-relaxed", value ? "text-ink" : "text-muted")}>
        {value || fallback || "—"}
      </dd>
    </div>
  );
}
