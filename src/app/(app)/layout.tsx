import { and, count, eq, inArray, isNull, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { conversations, interests, messages, notifications, profilePhotos } from "@/db/schema";
import { AppShell, type ShellViewer } from "@/components/app/app-shell";
import { requireUser } from "@/lib/data/access";
import { getViewer } from "@/lib/data/access";
import { calculateAge } from "@/lib/format";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const viewer = await getViewer();
  const db = await getDb();

  let shellViewer: ShellViewer = null;
  let interestCount = 0;
  let chatCount = 0;

  if (viewer) {
    const [photoRows, interestRows, conversationRows] = await Promise.all([
      db
        .select({ id: profilePhotos.id })
        .from(profilePhotos)
        .where(and(eq(profilePhotos.profileId, viewer.profile.id), eq(profilePhotos.status, "approved")))
        .orderBy(profilePhotos.isPrimary, profilePhotos.sortOrder)
        .limit(1),
      db
        .select({ value: count() })
        .from(interests)
        .where(and(eq(interests.receiverProfileId, viewer.profile.id), eq(interests.status, "pending"))),
      db
        .select({ id: conversations.id })
        .from(conversations)
        .where(eq(conversations.profileAId, viewer.profile.id)),
    ]);

    interestCount = interestRows[0]?.value ?? 0;

    const conversationIds = conversationRows
      .concat(
        await db
          .select({ id: conversations.id })
          .from(conversations)
          .where(eq(conversations.profileBId, viewer.profile.id)),
      )
      .map((row) => row.id);

    if (conversationIds.length > 0) {
      const unread = await db
        .select({ value: count() })
        .from(messages)
        .where(
          and(
            inArray(messages.conversationId, conversationIds),
            ne(messages.senderProfileId, viewer.profile.id),
            isNull(messages.readAt),
          ),
        );
      chatCount = unread[0]?.value ?? 0;
    }

    shellViewer = {
      profileId: viewer.profile.id,
      displayName: viewer.profile.displayName,
      age: calculateAge(viewer.profile.dateOfBirth),
      locality: viewer.location
        ? viewer.location.name
        : viewer.profile.livesInKolkata
          ? "Kolkata"
          : viewer.profile.currentCity || "Outside Kolkata",
      completeness: viewer.profile.completeness,
      photoId: photoRows[0]?.id ?? null,
      status: viewer.profile.status,
    };
  }

  const notificationRows = await db
    .select({ value: count() })
    .from(notifications)
    .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));

  if (!viewer && user.role !== "member") {
    // Staff without a member profile still get a usable shell; moderation lives at /admin.
  }

  return (
    <AppShell
      viewer={shellViewer}
      phone={user.phone}
      isStaff={user.role === "admin" || user.role === "moderator"}
      counts={{
        interests: interestCount,
        notifications: notificationRows[0]?.value ?? 0,
        chats: chatCount,
      }}
    >
      {children}
    </AppShell>
  );
}
