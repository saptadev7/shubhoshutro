import Link from "next/link";
import { redirect } from "next/navigation";
import { BellOff, ChevronRight, Lock, MessageCircle } from "lucide-react";
import { and, count, desc, eq, inArray, isNull, ne, or } from "drizzle-orm";
import { getDb } from "@/db";
import { connections, conversations, messages, profiles } from "@/db/schema";
import { Avatar, EmptyState, PageHeader } from "@/components/app/profile-bits";
import { Badge, Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { filterDiscoverableProfileIds, getPhotoMapForProfiles, getViewer, viewerDiscoveryParty } from "@/lib/data/access";
import { formatRelativeTime } from "@/lib/format";
import { getI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const metadata = { title: "Chats" };

export default async function ChatsPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/onboarding");
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const db = await getDb();
  const me = viewer.profile.id;

  const allRows = await db
    .select({ conversation: conversations, connectionStatus: connections.status })
    .from(conversations)
    .innerJoin(connections, eq(connections.id, conversations.connectionId))
    .where(or(eq(conversations.profileAId, me), eq(conversations.profileBId, me)))
    .orderBy(desc(conversations.lastMessageAt))
    .limit(100);

  const otherIdFor = (conversation: (typeof allRows)[number]["conversation"]) =>
    conversation.profileAId === me ? conversation.profileBId : conversation.profileAId;
  const discoverable = await filterDiscoverableProfileIds(
    viewerDiscoveryParty(viewer),
    allRows.map((row) => otherIdFor(row.conversation)),
  );
  // Two-way audience rule: conversations with members hidden by either side's preference are not listed.
  const rows = allRows.filter((row) => discoverable.has(otherIdFor(row.conversation)));
  const otherIds = rows.map((row) => otherIdFor(row.conversation));
  const convIds = rows.map((row) => row.conversation.id);

  const [otherProfiles, lastMessages, unreadRows] = await Promise.all([
    otherIds.length > 0 ? db.select().from(profiles).where(inArray(profiles.id, otherIds)) : Promise.resolve([]),
    convIds.length > 0
      ? db
          .select()
          .from(messages)
          .where(inArray(messages.conversationId, convIds))
          .orderBy(desc(messages.createdAt))
          .limit(600)
      : Promise.resolve([]),
    convIds.length > 0
      ? db
          .select({ conversationId: messages.conversationId, value: count() })
          .from(messages)
          .where(
            and(
              inArray(messages.conversationId, convIds),
              ne(messages.senderProfileId, me),
              isNull(messages.readAt),
            ),
          )
          .groupBy(messages.conversationId)
      : Promise.resolve([]),
  ]);

  const photoMap = await getPhotoMapForProfiles(
    me,
    otherProfiles.map((p) => ({ id: p.id, photoVisibility: p.photoVisibility })),
  );
  const profileMap = new Map(otherProfiles.map((p) => [p.id, p]));
  const lastByConv = new Map<string, (typeof lastMessages)[number]>();
  for (const message of lastMessages) {
    if (!lastByConv.has(message.conversationId)) lastByConv.set(message.conversationId, message);
  }
  const unreadMap = new Map(unreadRows.map((row) => [row.conversationId, row.value]));

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader kicker={t.nav.chats} title={t.chat.title} subtitle={t.chat.subtitle} />

      {rows.length === 0 ? (
        <EmptyState
          icon={<MessageCircle className="size-5" aria-hidden />}
          title={t.chat.emptyTitle}
          body={t.chat.emptyBody}
          action={
            <Link href="/discover" className={buttonVariants({ size: "sm" })}>
              {t.chat.findMatches}
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-line">
            {rows.map(({ conversation, connectionStatus }) => {
              const otherId = conversation.profileAId === me ? conversation.profileBId : conversation.profileAId;
              const other = profileMap.get(otherId);
              if (!other) return null;
              const isActive = connectionStatus === "active";
              const muted = conversation.profileAId === me ? conversation.mutedByA : conversation.mutedByB;
              const last = lastByConv.get(conversation.id);
              const unread = isActive ? unreadMap.get(conversation.id) ?? 0 : 0;
              const photo = other.photoVisibility === "hidden" && !isActive ? null : photoMap.get(other.id)?.[0]?.id ?? null;
              const preview = !isActive
                ? t.chat.conversationEnded
                : last
                  ? last.kind === "contact"
                    ? isBn
                      ? "যোগাযোগের নম্বর শেয়ার করা হয়েছে"
                      : "Contact number shared"
                    : `${last.senderProfileId === me ? `${t.chat.you}: ` : ""}${last.body}`
                  : t.chat.firstMessage;

              return (
                <li key={conversation.id}>
                  <Link
                    href={`/messages/${conversation.id}`}
                    className={cn(
                      "flex min-h-[76px] items-center gap-3.5 px-4 py-4 transition-colors active:bg-paper hover:bg-paper/60 sm:px-5",
                      !isActive && "opacity-65",
                    )}
                  >
                    <Avatar
                      name={other.displayName}
                      seed={other.id}
                      photoId={photo}
                      className="size-13 shrink-0 text-base"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={cn("truncate text-sm text-ink", unread > 0 ? "font-extrabold" : "font-bold")}>
                          {other.displayName}
                        </span>
                        {!isActive ? (
                          <Badge tone="neutral" className="text-[10px]">
                            <Lock className="size-2.5" aria-hidden />
                            {isBn ? "বন্ধ" : "Closed"}
                          </Badge>
                        ) : null}
                        {isActive && muted ? (
                          <BellOff className="size-3.5 shrink-0 text-muted" aria-label={t.chat.muted} />
                        ) : null}
                      </span>
                      <span
                        className={cn(
                          "mt-1 block truncate text-sm",
                          unread > 0 ? "font-semibold text-ink" : "text-muted",
                        )}
                      >
                        {preview}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className="text-[11px] text-muted">
                        {formatRelativeTime(last?.createdAt ?? conversation.lastMessageAt, locale)}
                      </span>
                      {unread > 0 ? (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-sindoor px-1.5 text-[10px] font-bold text-white">
                          {unread > 99 ? "99+" : unread}
                        </span>
                      ) : (
                        <ChevronRight className="size-4 text-muted" aria-hidden />
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
