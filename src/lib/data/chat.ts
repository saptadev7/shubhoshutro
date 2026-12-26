import "server-only";
import { and, eq, or } from "drizzle-orm";
import { getDb } from "@/db";
import { connections, conversations, profiles, users } from "@/db/schema";
import { toDiscoveryParty } from "@/lib/data/access";
import { canDiscover } from "@/lib/domain/verification";

export type ConversationAccess = {
  conversation: typeof conversations.$inferSelect;
  connection: typeof connections.$inferSelect;
  otherProfile: typeof profiles.$inferSelect;
  otherUserId: string;
  selfIsA: boolean;
  active: boolean;
};

export async function getConversationAccess(
  conversationId: string,
  viewerProfileId: string,
): Promise<ConversationAccess | null> {
  const db = await getDb();
  const rows = await db
    .select({
      conversation: conversations,
      connection: connections,
      otherProfile: profiles,
    })
    .from(conversations)
    .innerJoin(connections, eq(connections.id, conversations.connectionId))
    .innerJoin(
      profiles,
      or(
        and(
          eq(conversations.profileAId, viewerProfileId),
          eq(profiles.id, conversations.profileBId),
        ),
        and(
          eq(conversations.profileBId, viewerProfileId),
          eq(profiles.id, conversations.profileAId),
        ),
      ),
    )
    .where(
      and(
        eq(conversations.id, conversationId),
        or(
          eq(conversations.profileAId, viewerProfileId),
          eq(conversations.profileBId, viewerProfileId),
        ),
      ),
    )
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  // Two-way audience rule: an explicit visibility preference on either side ends access to the conversation.
  const [viewerRows, otherUserRows] = await Promise.all([
    db
      .select({
        profile: profiles,
        identityVerificationStatus: users.identityVerificationStatus,
        aadhaarVerifiedAt: users.aadhaarVerifiedAt,
      })
      .from(profiles)
      .innerJoin(users, eq(users.id, profiles.userId))
      .where(eq(profiles.id, viewerProfileId))
      .limit(1),
    db
      .select({
        identityVerificationStatus: users.identityVerificationStatus,
        aadhaarVerifiedAt: users.aadhaarVerifiedAt,
      })
      .from(users)
      .where(eq(users.id, row.otherProfile.userId))
      .limit(1),
  ]);
  const viewerRow = viewerRows[0];
  const otherUser = otherUserRows[0];
  if (!viewerRow || !otherUser) return null;

  const allowed = canDiscover(
    toDiscoveryParty(viewerRow.profile, {
      identityVerificationStatus: viewerRow.identityVerificationStatus,
      aadhaarVerifiedAt: viewerRow.aadhaarVerifiedAt,
    }),
    toDiscoveryParty(row.otherProfile, {
      identityVerificationStatus: otherUser.identityVerificationStatus,
      aadhaarVerifiedAt: otherUser.aadhaarVerifiedAt,
    }),
  );
  if (!allowed) return null;

  return {
    conversation: row.conversation,
    connection: row.connection,
    otherProfile: row.otherProfile,
    otherUserId: row.otherProfile.userId,
    selfIsA: row.conversation.profileAId === viewerProfileId,
    active: row.connection.status === "active",
  };
}

export type ChatMessageDto = {
  id: string;
  senderProfileId: string;
  body: string;
  kind: "text" | "contact" | "system";
  flagReason: string | null;
  readAt: string | null;
  createdAt: string;
};
