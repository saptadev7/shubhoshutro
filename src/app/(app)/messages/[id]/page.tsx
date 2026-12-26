import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { and, asc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { locations, messages } from "@/db/schema";
import { ChatClient } from "@/components/app/chat-client";
import { getPhotoMapForProfiles, getViewer, locationLabel } from "@/lib/data/access";
import { getConversationAccess } from "@/lib/data/chat";
import { isIdentityVerified } from "@/lib/domain/verification";
import { calculateAge } from "@/lib/format";
import { getI18n } from "@/lib/i18n";

export const metadata = { title: "Chat" };

export default async function ChatDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect("/onboarding");

  const access = await getConversationAccess(id, viewer.profile.id);
  if (!access) notFound();

  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const db = await getDb();
  const now = new Date();

  if (access.active) {
    await db
      .update(messages)
      .set({ readAt: now })
      .where(
        and(
          eq(messages.conversationId, id),
          eq(messages.senderProfileId, access.otherProfile.id),
          isNull(messages.readAt),
        ),
      );
  }

  const [messageRows, photoMap, locRows] = await Promise.all([
    db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(asc(messages.createdAt))
      .limit(200),
    getPhotoMapForProfiles(viewer.profile.id, [
      { id: access.otherProfile.id, photoVisibility: access.otherProfile.photoVisibility },
    ]),
    access.otherProfile.currentLocalityId
      ? db.select().from(locations).where(eq(locations.id, access.otherProfile.currentLocalityId)).limit(1)
      : Promise.resolve([]),
  ]);

  const viewerAadhaarVerified = isIdentityVerified(viewer.user);
  const initialMessages = messageRows.map((row) => ({
    id: row.id,
    senderProfileId: row.senderProfileId,
    body: row.kind === "contact" && !viewerAadhaarVerified ? "LOCKED_AADHAAR_REQUIRED" : row.body,
    kind: row.kind,
    flagReason: row.flagReason,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  }));

  const other = access.otherProfile;
  const otherLocality =
    other.livesInKolkata && locRows[0]
      ? locationLabel(locRows[0], locale)
      : other.currentCity || (isBn ? "কলকাতা" : "Kolkata");
  const otherPhotoId =
    other.photoVisibility === "hidden" && !access.active
      ? null
      : photoMap.get(other.id)?.[0]?.id ?? null;

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/messages"
        className="mb-3 inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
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
        otherPhotoId={otherPhotoId}
        initialMessages={initialMessages}
        initialSyncAt={now.toISOString()}
        active={access.active}
        muted={access.selfIsA ? access.conversation.mutedByA : access.conversation.mutedByB}
        endedByMe={access.connection.endedByProfileId === viewer.profile.id}
        viewerAadhaarVerified={viewerAadhaarVerified}
      />
    </div>
  );
}
