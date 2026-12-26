import { NextResponse } from "next/server";
import { desc, eq, or } from "drizzle-orm";
import { getDb } from "@/db";
import {
  biodataShareTokens,
  blocks,
  connections,
  consentRecords,
  conversations,
  interests,
  messages,
  notifications,
  profilePhotos,
  profilePreferences,
  profiles,
  savedSearches,
  shortlists,
  supportTickets,
  users,
} from "@/db/schema";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = await getDb();
  const userRows = await db
    .select({
      id: users.id,
      phone: users.phone,
      phoneVerifiedAt: users.phoneVerifiedAt,
      aadhaarVerifiedAt: users.aadhaarVerifiedAt,
      identityVerificationStatus: users.identityVerificationStatus,
      identityVerificationConsentAt: users.identityVerificationConsentAt,
      identityVerificationUpdatedAt: users.identityVerificationUpdatedAt,
      email: users.email,
      emailVerifiedAt: users.emailVerifiedAt,
      role: users.role,
      status: users.status,
      locale: users.locale,
      lastActiveAt: users.lastActiveAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, sessionUser.id))
    .limit(1);

  const profileRows = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, sessionUser.id))
    .limit(1);
  const profile = profileRows[0] ?? null;

  const [consents, notifs, tickets] = await Promise.all([
    db.select().from(consentRecords).where(eq(consentRecords.userId, sessionUser.id)),
    db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, sessionUser.id))
      .orderBy(desc(notifications.createdAt))
      .limit(200),
    db.select().from(supportTickets).where(eq(supportTickets.userId, sessionUser.id)),
  ]);

  let profileData: Record<string, unknown> | null = null;
  if (profile) {
    const [
      prefsRows,
      photos,
      sentOrReceivedInterests,
      userConnections,
      userShortlists,
      userBlocks,
      userSavedSearches,
      userConversations,
      sentMessages,
      shareTokens,
    ] = await Promise.all([
      db.select().from(profilePreferences).where(eq(profilePreferences.profileId, profile.id)).limit(1),
      db
        .select({
          id: profilePhotos.id,
          status: profilePhotos.status,
          isPrimary: profilePhotos.isPrimary,
          sortOrder: profilePhotos.sortOrder,
          createdAt: profilePhotos.createdAt,
        })
        .from(profilePhotos)
        .where(eq(profilePhotos.profileId, profile.id)),
      db
        .select()
        .from(interests)
        .where(
          or(eq(interests.senderProfileId, profile.id), eq(interests.receiverProfileId, profile.id)),
        ),
      db
        .select()
        .from(connections)
        .where(or(eq(connections.profileAId, profile.id), eq(connections.profileBId, profile.id))),
      db.select().from(shortlists).where(eq(shortlists.profileId, profile.id)),
      db.select().from(blocks).where(eq(blocks.blockerProfileId, profile.id)),
      db.select().from(savedSearches).where(eq(savedSearches.profileId, profile.id)),
      db
        .select()
        .from(conversations)
        .where(or(eq(conversations.profileAId, profile.id), eq(conversations.profileBId, profile.id))),
      db.select().from(messages).where(eq(messages.senderProfileId, profile.id)),
      db
        .select({
          id: biodataShareTokens.id,
          expiresAt: biodataShareTokens.expiresAt,
          revokedAt: biodataShareTokens.revokedAt,
          createdAt: biodataShareTokens.createdAt,
        })
        .from(biodataShareTokens)
        .where(eq(biodataShareTokens.profileId, profile.id)),
    ]);

    profileData = {
      profile,
      preferences: prefsRows[0] ?? null,
      photos,
      interests: sentOrReceivedInterests,
      connections: userConnections,
      shortlists: userShortlists,
      blocks: userBlocks,
      savedSearches: userSavedSearches,
      conversations: userConversations,
      sentMessages,
      biodataShareTokens: shareTokens,
    };
  }

  const payload = {
    exportedAt: new Date().toISOString(),
    platform: "Shubhoshutro (শুভসূত্র)",
    account: userRows[0] ?? null,
    consentRecords: consents,
    notifications: notifs,
    supportTickets: tickets,
    matrimonialProfile: profileData,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="shubhoshutro-my-data.json"',
      "Cache-Control": "no-store",
    },
  });
}
