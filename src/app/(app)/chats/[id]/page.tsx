import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { locations, messages } from "@/db/schema";
import { ChatClient } from "@/components/app/chat-client";
import { getPhotoMapForProfiles, getViewer, locationLabel } from "@/lib/data/access";
import { getConversationAccess, type ChatMessageDto } from "@/lib/data/chat";
import { calculateAge } from "@/lib/format";
import { getI18n } from "@/lib/i18n";

export const metadata = { title: "Chat" };

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect("/onboarding");
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";

  const access = await getConversationAccess(id, viewer.profile.id);
  if (!access) notFound();

  const db = await getDb();
  const [messageRows, locationRows, photoMap] = await Promise.all([
    db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(asc(messages.createdAt))
      .limit(200),
    access.otherProfile.currentLocalityId
      ? db.select().from(locations).where(eq(locations.id, access.otherProfile.currentLocalityId)).limit(1)
      : Promise.resolve([]),
    getPhotoMapForProfiles(viewer.profile.id, [
      { id: access.otherProfile.id, photoVisibility: access.otherProfile.photoVisibility },
    ]),
  ]);

  const other = access.otherProfile;
  const otherLocality = other.livesInKolkata
    ? locationRows[0]
      ? locationLabel(locationRows[0], locale)
      : other.currentCity || (isBn ? "কলকাতা" : "Kolkata")
    : other.currentCity || (isBn ? "কলকাতার বাইরে" : "Outside Kolkata");

  const initialMessages: ChatMessageDto[] = messageRows.map((row) => ({
    id: row.id,
    senderProfileId: row.senderProfileId,
    body: row.body,
    kind: row.kind,
    flagReason: row.flagReason,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  }));

  const muted = access.selfIsA ? access.conversation.mutedByA : access.conversation.mutedByB;
  const endedByMe = !access.active && access.connection.endedByProfileId === viewer.profile.id;

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/chats"
        className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        {t.nav.chats}
      </Link>

      <ChatClient
        conversationId={id}
        viewerProfileId={viewer.profile.id}
        otherProfileId={other.id}
        otherName={other.displayName}
        otherAge={calculateAge(other.dateOfBirth)}
        otherLocality={otherLocality}
        otherPhotoId={photoMap.get(other.id)?.[0]?.id ?? null}
        initialMessages={initialMessages}
        initialSyncAt={new Date().toISOString()}
        active={access.active}
        muted={muted}
        endedByMe={endedByMe}
      />
    </div>
  );
}
