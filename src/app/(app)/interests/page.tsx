import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Check,
  Clock,
  Inbox,
  MapPin,
  MessageCircle,
  Send,
  Users,
  X,
} from "lucide-react";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { getDb } from "@/db";
import { connections, conversations, interests, profiles } from "@/db/schema";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Avatar, EmptyState, PageHeader } from "@/components/app/profile-bits";
import {
  acceptInterestAction,
  declineInterestAction,
  withdrawInterestAction,
} from "@/app/actions/interests";
import {
  filterDiscoverableProfileIds,
  getAllLocations,
  getPhotoMapForProfiles,
  getViewer,
  locationLabel,
  viewerDiscoveryParty,
  type LocationSummary,
} from "@/lib/data/access";
import type { ProfileRow } from "@/lib/data/access";
import { calculateAge, formatRelativeTime } from "@/lib/format";
import { getI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Tab = "received" | "sent" | "accepted";

export default async function InterestsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer) redirect("/onboarding");
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const { tab: rawTab } = await searchParams;
  const tab: Tab = rawTab === "sent" ? "sent" : rawTab === "accepted" ? "accepted" : "received";

  const db = await getDb();
  const me = viewer.profile.id;

  const [receivedRows, sentRows, connectionRows] = await Promise.all([
    db
      .select()
      .from(interests)
      .where(and(eq(interests.receiverProfileId, me), eq(interests.status, "pending")))
      .orderBy(desc(interests.createdAt)),
    db
      .select()
      .from(interests)
      .where(and(eq(interests.senderProfileId, me), inArray(interests.status, ["pending", "declined"])))
      .orderBy(desc(interests.createdAt)),
    db
      .select()
      .from(connections)
      .where(
        and(
          eq(connections.status, "active"),
          or(eq(connections.profileAId, me), eq(connections.profileBId, me)),
        ),
      )
      .orderBy(desc(connections.createdAt)),
  ]);

  // Map conversation per connection
  const connectionIds = connectionRows.map((row) => row.id);
  const conversationRows =
    connectionIds.length > 0
      ? await db
          .select({ id: conversations.id, connectionId: conversations.connectionId })
          .from(conversations)
          .where(inArray(conversations.connectionId, connectionIds))
      : [];
  const convByConnection = new Map(conversationRows.map((row) => [row.connectionId, row.id]));

  const otherIds = new Set<string>();
  for (const row of receivedRows) otherIds.add(row.senderProfileId);
  for (const row of sentRows) otherIds.add(row.receiverProfileId);
  for (const row of connectionRows) otherIds.add(row.profileAId === me ? row.profileBId : row.profileAId);

  const ids = Array.from(otherIds);
  const [profileRows, allLocations, photoMap] = await Promise.all([
    ids.length > 0
      ? db.select().from(profiles).where(inArray(profiles.id, ids))
      : Promise.resolve([] as ProfileRow[]),
    getAllLocations(),
    getPhotoMapForProfiles(
      me,
      await db
        .select({ id: profiles.id, photoVisibility: profiles.photoVisibility })
        .from(profiles)
        .where(ids.length > 0 ? inArray(profiles.id, ids) : eq(profiles.id, "__none__")),
    ),
  ]);

  const profileMap = new Map(profileRows.map((row) => [row.id, row]));
  const locMap = new Map<string, LocationSummary>(allLocations.map((row) => [row.id, row]));
  const photoFor = (profile: ProfileRow) =>
    profile.photoVisibility === "hidden" ? null : photoMap.get(profile.id)?.[0]?.id ?? null;

  const locText = (profile: ProfileRow | undefined) => {
    if (!profile) return "";
    if (profile.livesInKolkata) {
      const row = profile.currentLocalityId ? locMap.get(profile.currentLocalityId) : null;
      return row ? locationLabel(row, locale) : profile.currentCity || (isBn ? "কলকাতা" : "Kolkata");
    }
    return profile.currentCity || (isBn ? "কলকাতার বাইরে" : "Outside Kolkata");
  };

  // Permission for contact visibility: received pending can be viewed if approved; if sender's profile is no longer approved hide content
  // Two-way audience rule: an explicit visibility preference on either side hides the member from interests too.
  const discoverable = await filterDiscoverableProfileIds(viewerDiscoveryParty(viewer), ids);
  const visibleProfile = (id: string) => {
    const p = profileMap.get(id);
    if (!p) return null;
    if (p.status !== "approved" || p.visibility === "hidden") return null;
    if (!discoverable.has(id)) return null;
    return p;
  };

  const messages = {
    interest_accepted: t.interests.acceptedNotice,
    interest_declined: t.interests.declinedNotice,
    interest_withdrawn: t.interests.withdrawnNotice,
    not_pending: isBn ? "এই আগ্রহটি আর অপেক্ষমাণ নেই।" : "This interest is no longer pending.",
    profile_not_approved: isBn
      ? "প্রোফাইল অনুমোদনের পরেই আগ্রহ গ্রহণ করা যাবে।"
      : "You can respond to interests once your profile is approved.",
  };

  const tabs: { key: Tab; label: string; count: number; icon: React.ElementType }[] = [
    { key: "received", label: t.interests.tabReceived, count: receivedRows.length, icon: Inbox },
    { key: "sent", label: t.interests.tabSent, count: sentRows.length, icon: Send },
    { key: "accepted", label: t.interests.tabAccepted, count: connectionRows.length, icon: Users },
  ];

  const renderPersonCard = (profile: ProfileRow, children: React.ReactNode) => {
    const age = calculateAge(profile.dateOfBirth);
    return (
      <Card key={profile.id} className="overflow-hidden">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:p-5">
          <Link href={`/profiles/${profile.id}`} className="shrink-0 self-start">
            <Avatar
              name={profile.displayName}
              seed={profile.id}
              photoId={photoFor(profile)}
              className="size-16 text-lg sm:size-20 sm:text-xl"
            />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <Link
                href={`/profiles/${profile.id}`}
                className="text-base font-bold text-ink hover:underline hover:decoration-mustard hover:decoration-2 hover:underline-offset-4"
              >
                {profile.displayName}
              </Link>
              <span className="text-sm text-muted">{age}</span>
              {profile.qualification ? (
                <span className="text-xs text-muted">· {t.enums.education[profile.qualification]}</span>
              ) : null}
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{locText(profile)}</span>
              {profile.occupation ? <span className="truncate">· {profile.occupation}</span> : null}
            </p>
            {children}
          </div>
        </div>
      </Card>
    );
  };

  const renderNote = (note: string | null, label: string) =>
    note ? (
      <blockquote className="mt-3 rounded-2xl border border-line bg-paper/70 px-4 py-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">{label}</p>
        <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink">{note}</p>
      </blockquote>
    ) : null;

  const nav = (
    <div className="mb-6 flex gap-1.5 overflow-x-auto rounded-[12px] border border-line-strong bg-paper p-1.5 no-scrollbar">
      {tabs.map((item) => {
        const active = tab === item.key;
        return (
          <Link
            key={item.key}
            href={`/interests?tab=${item.key}`}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 flex-1 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[9px] px-3.5 py-2 text-sm font-semibold transition-all active:scale-[0.98]",
              active ? "bg-mustard text-ink shadow-[inset_0_0_0_1px_#080808]" : "text-ink/70 hover:bg-shankha hover:text-ink",
            )}
          >
            <item.icon className={cn("size-4", active ? "text-ink" : "text-muted")} aria-hidden />
            {item.label}
            {item.count > 0 ? (
              <span
                className={cn(
                  "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold",
                  active ? "bg-ink text-mustard" : "bg-shankha text-ink",
                )}
              >
                {item.count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader kicker={t.nav.interests} title={t.interests.title} subtitle={t.interests.subtitle} />
      {nav}

      {tab === "received" ? (
        receivedRows.length === 0 ? (
          <EmptyState
            icon={<Inbox className="size-5" aria-hidden />}
            title={t.interests.emptyReceivedTitle}
            body={t.interests.emptyReceivedBody}
            action={
              <Link href="/discover" className={buttonVariants({ size: "sm" })}>
                {t.interests.findMatches}
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {receivedRows.map((row) => {
              const sender = visibleProfile(row.senderProfileId);
              const time = formatRelativeTime(row.createdAt, locale);
              if (!sender) {
                return (
                  <Card key={row.id} className="p-5 text-sm text-muted">
                    <div className="flex items-center justify-between gap-3">
                      <span>{t.profile.unavailableTitle}</span>
                      <span className="text-xs">{time}</span>
                    </div>
                  </Card>
                );
              }
              return renderPersonCard(
                sender,
                <>
                  <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
                    <Clock className="size-3" aria-hidden />
                    {time}
                  </p>
                  {renderNote(row.note, t.interests.noteLabel) ?? (
                    <p className="mt-3 text-xs italic text-muted">{t.interests.noNote}</p>
                  )}
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <ActionForm action={acceptInterestAction} messages={messages}>
                      <input type="hidden" name="interestId" value={row.id} />
                      <ActionSubmit size="sm">
                        <Check aria-hidden />
                        {t.profile.accept}
                      </ActionSubmit>
                    </ActionForm>
                    <ActionForm action={declineInterestAction} messages={messages}>
                      <input type="hidden" name="interestId" value={row.id} />
                      <ActionSubmit size="sm" variant="outline">
                        <X aria-hidden />
                        {t.profile.decline}
                      </ActionSubmit>
                    </ActionForm>
                    <Link
                      href={`/profiles/${sender.id}`}
                      className={buttonVariants({ variant: "ghost", size: "sm", className: "ml-auto" })}
                    >
                      {t.interests.viewProfile}
                      <ArrowRight aria-hidden />
                    </Link>
                  </div>
                </>,
              );
            })}
          </div>
        )
      ) : null}

      {tab === "sent" ? (
        sentRows.length === 0 ? (
          <EmptyState
            icon={<Send className="size-5" aria-hidden />}
            title={t.interests.emptySentTitle}
            body={t.interests.emptySentBody}
            action={
              <Link href="/discover" className={buttonVariants({ size: "sm" })}>
                {t.interests.findMatches}
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {sentRows.map((row) => {
              const receiver = visibleProfile(row.receiverProfileId);
              if (!receiver) {
                return (
                  <Card key={row.id} className="p-5 text-sm text-muted">
                    {t.profile.unavailableTitle}
                  </Card>
                );
              }
              return renderPersonCard(
                receiver,
                <>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {row.status === "pending" ? (
                      <Badge tone="mustard">
                        <Clock className="size-3" aria-hidden />
                        {t.profile.interestPending}
                      </Badge>
                    ) : (
                      <Badge tone="sindoor">
                        <X className="size-3" aria-hidden />
                        {t.profile.interestDeclined}
                      </Badge>
                    )}
                    <span className="text-[11px] text-muted">{formatRelativeTime(row.createdAt, locale)}</span>
                  </div>
                  {renderNote(row.note, isBn ? "আপনার বার্তা" : "Your note")}
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {row.status === "pending" ? (
                      <ActionForm action={withdrawInterestAction} messages={messages}>
                        <input type="hidden" name="interestId" value={row.id} />
                        <ActionSubmit size="sm" variant="outline">
                          {t.profile.withdraw}
                        </ActionSubmit>
                      </ActionForm>
                    ) : null}
                    <Link
                      href={`/profiles/${receiver.id}`}
                      className={buttonVariants({ variant: "ghost", size: "sm", className: "ml-auto" })}
                    >
                      {t.interests.viewProfile}
                      <ArrowRight aria-hidden />
                    </Link>
                  </div>
                </>,
              );
            })}
          </div>
        )
      ) : null}

      {tab === "accepted" ? (
        connectionRows.length === 0 ? (
          <EmptyState
            icon={<Users className="size-5" aria-hidden />}
            title={t.interests.emptyAcceptedTitle}
            body={t.interests.emptyAcceptedBody}
            action={
              <Link href="/discover" className={buttonVariants({ size: "sm" })}>
                {t.interests.findMatches}
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {connectionRows.map((conn) => {
              const otherId = conn.profileAId === me ? conn.profileBId : conn.profileAId;
              const other = discoverable.has(otherId) ? profileMap.get(otherId) : undefined;
              if (!other) return null;
              const convId = convByConnection.get(conn.id);
              return (
                <Card key={conn.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
                  <Link href={`/profiles/${other.id}`} className="shrink-0 self-start">
                    <Avatar
                      name={other.displayName}
                      seed={other.id}
                      photoId={photoFor(other)}
                      className="size-16 text-lg"
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/profiles/${other.id}`}
                      className="text-base font-bold text-ink hover:underline hover:decoration-mustard hover:decoration-2 hover:underline-offset-4"
                    >
                      {other.displayName}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted">{locText(other)}</p>
                    <p className="mt-1 text-[11px] text-moss">
                      {t.interests.acceptedOn.replace("{date}", formatRelativeTime(conn.createdAt, locale))}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {convId ? (
                      <Link href={`/messages/${convId}`} className={buttonVariants({ size: "sm" })}>
                        <MessageCircle aria-hidden />
                        {t.interests.openChat}
                      </Link>
                    ) : null}
                    <Link
                      href={`/profiles/${other.id}`}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      {t.interests.viewProfile}
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : null}
    </div>
  );
}
