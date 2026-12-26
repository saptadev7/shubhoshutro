"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, count, eq, gt, or } from "drizzle-orm";
import { getDb } from "@/db";
import {
  blocks,
  connections,
  conversations,
  hiddenProfiles,
  interests,
  messages,
  profiles,
  reports,
  shortlists,
} from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import {
  canPartyDiscoverProfile,
  getCompletedViewer,
  getProfileAccess,
  viewerDiscoveryParty,
} from "@/lib/data/access";
import { notify } from "@/lib/data/notify";
import { actionError, actionSuccess, type ActionState } from "@/lib/action-state";
import { INTEREST_NOTE_MAX } from "@/lib/domain/constants";
import { reportSchema } from "@/lib/validation";

const DAILY_INTEREST_LIMIT = 30;

function revalidateSocial(targetProfileId?: string) {
  for (const path of ["/home", "/discover", "/interests", "/notifications", "/shortlist", "/messages"]) {
    revalidatePath(path);
  }
  if (targetProfileId) revalidatePath(`/profiles/${targetProfileId}`);
}

async function pairIsBlocked(a: string, b: string): Promise<boolean> {
  const db = await getDb();
  const rows = await db
    .select({ blocker: blocks.blockerProfileId })
    .from(blocks)
    .where(
      or(
        and(eq(blocks.blockerProfileId, a), eq(blocks.blockedProfileId, b)),
        and(eq(blocks.blockerProfileId, b), eq(blocks.blockedProfileId, a)),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

async function blockPair(blockerProfileId: string, blockedProfileId: string): Promise<void> {
  const db = await getDb();
  const now = new Date();

  await db
    .insert(blocks)
    .values({ blockerProfileId, blockedProfileId })
    .onConflictDoNothing();

  await db
    .update(connections)
    .set({ status: "blocked", endedAt: now, endedByProfileId: blockerProfileId })
    .where(
      and(
        eq(connections.status, "active"),
        or(
          and(eq(connections.profileAId, blockerProfileId), eq(connections.profileBId, blockedProfileId)),
          and(eq(connections.profileAId, blockedProfileId), eq(connections.profileBId, blockerProfileId)),
        ),
      ),
    );

  await db
    .update(interests)
    .set({ status: "withdrawn", respondedAt: now })
    .where(
      and(
        eq(interests.status, "pending"),
        or(
          and(eq(interests.senderProfileId, blockerProfileId), eq(interests.receiverProfileId, blockedProfileId)),
          and(eq(interests.senderProfileId, blockedProfileId), eq(interests.receiverProfileId, blockerProfileId)),
        ),
      ),
    );

  await db
    .delete(shortlists)
    .where(
      or(
        and(eq(shortlists.profileId, blockerProfileId), eq(shortlists.targetProfileId, blockedProfileId)),
        and(eq(shortlists.profileId, blockedProfileId), eq(shortlists.targetProfileId, blockerProfileId)),
      ),
    );
}

export async function sendInterestAction(
  targetProfileId: string,
  rawNote: string,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  if (viewer.profile.status !== "approved") return actionError("profile_not_approved");
  if (viewer.profile.visibility === "hidden") return actionError("profile_hidden");
  if (viewer.profile.id === targetProfileId) return actionError("self");

  const note = rawNote.trim().slice(0, INTEREST_NOTE_MAX);
  const db = await getDb();

  const targetRows = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, targetProfileId))
    .limit(1);
  const target = targetRows[0];
  if (!target || target.status !== "approved" || target.visibility === "hidden") {
    return actionError("not_found");
  }
  if (target.gender === viewer.profile.gender) return actionError("not_found");
  if (await pairIsBlocked(viewer.profile.id, target.id)) return actionError("not_found");
  if (!(await canPartyDiscoverProfile(viewerDiscoveryParty(viewer), target.id))) {
    return actionError("not_found");
  }

  const existingSame = await db
    .select()
    .from(interests)
    .where(
      and(
        eq(interests.senderProfileId, viewer.profile.id),
        eq(interests.receiverProfileId, target.id),
      ),
    )
    .limit(1);
  const same = existingSame[0];
  if (same) {
    if (same.status === "pending") return actionError("already_sent");
    if (same.status === "accepted") return actionError("already_connected");
    if (same.status === "declined") return actionError("declined_before");
  }

  const reverseRows = await db
    .select()
    .from(interests)
    .where(
      and(eq(interests.senderProfileId, target.id), eq(interests.receiverProfileId, viewer.profile.id)),
    )
    .limit(1);
  const reverse = reverseRows[0];
  if (reverse?.status === "pending") return actionError("incoming_pending");
  if (reverse?.status === "accepted") return actionError("already_connected");

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const sentToday = await db
    .select({ value: count() })
    .from(interests)
    .where(and(eq(interests.senderProfileId, viewer.profile.id), gt(interests.createdAt, since)));
  if ((sentToday[0]?.value ?? 0) >= DAILY_INTEREST_LIMIT) {
    return actionError("daily_limit");
  }

  if (same && same.status === "withdrawn") {
    await db
      .update(interests)
      .set({ status: "pending", note: note || null, createdAt: new Date(), respondedAt: null })
      .where(eq(interests.id, same.id));
  } else {
    await db.insert(interests).values({
      senderProfileId: viewer.profile.id,
      receiverProfileId: target.id,
      note: note || null,
      status: "pending",
    });
  }

  await notify({
    userId: target.userId,
    type: "interest_received",
    titleBn: "নতুন আগ্রহ",
    titleEn: "New interest",
    bodyBn: `${viewer.profile.displayName} আপনার প্রোফাইলে আগ্রহ প্রকাশ করেছেন।`,
    bodyEn: `${viewer.profile.displayName} expressed interest in your profile.`,
    link: "/interests?tab=received",
  });

  revalidateSocial(target.id);
  return actionSuccess("interest_sent");
}

export async function acceptInterestAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  if (viewer.profile.status !== "approved") return actionError("profile_not_approved");
  const interestId = formData.get("interestId");
  if (typeof interestId !== "string") return actionError("invalid");

  const db = await getDb();
  const rows = await db.select().from(interests).where(eq(interests.id, interestId)).limit(1);
  const interest = rows[0];
  if (!interest || interest.receiverProfileId !== viewer.profile.id) return actionError("not_found");
  if (interest.status !== "pending") return actionError("not_pending");

  const senderRows = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, interest.senderProfileId))
    .limit(1);
  const sender = senderRows[0];
  if (!sender || sender.status !== "approved") return actionError("not_found");
  if (await pairIsBlocked(viewer.profile.id, sender.id)) return actionError("not_found");
  if (!(await canPartyDiscoverProfile(viewerDiscoveryParty(viewer), sender.id))) {
    return actionError("not_found");
  }

  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(interests)
      .set({ status: "accepted", respondedAt: now })
      .where(eq(interests.id, interest.id));

    const existingConnection = await tx
      .select({ id: connections.id })
      .from(connections)
      .where(
        and(
          eq(connections.status, "active"),
          or(
            and(eq(connections.profileAId, sender.id), eq(connections.profileBId, viewer.profile.id)),
            and(eq(connections.profileAId, viewer.profile.id), eq(connections.profileBId, sender.id)),
          ),
        ),
      )
      .limit(1);

    if (existingConnection.length === 0) {
      const [connection] = await tx
        .insert(connections)
        .values({
          profileAId: sender.id,
          profileBId: viewer.profile.id,
          interestId: interest.id,
          status: "active",
          createdAt: now,
        })
        .returning({ id: connections.id });

      await tx.insert(conversations).values({
        connectionId: connection.id,
        profileAId: sender.id,
        profileBId: viewer.profile.id,
        lastMessageAt: now,
        createdAt: now,
      });
    }
  });

  await notify({
    userId: sender.userId,
    type: "match",
    titleBn: "দুই পক্ষের সম্মতি!",
    titleEn: "It's a mutual connection!",
    bodyBn: `${viewer.profile.displayName} আপনার আগ্রহ গ্রহণ করেছেন। এখন আপনি চ্যাট করতে পারেন।`,
    bodyEn: `${viewer.profile.displayName} accepted your interest. You can chat now.`,
    link: "/messages",
  });

  revalidateSocial(sender.id);
  return actionSuccess("interest_accepted");
}

export async function declineInterestAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  const interestId = formData.get("interestId");
  if (typeof interestId !== "string") return actionError("invalid");

  const db = await getDb();
  const rows = await db.select().from(interests).where(eq(interests.id, interestId)).limit(1);
  const interest = rows[0];
  if (!interest || interest.receiverProfileId !== viewer.profile.id) return actionError("not_found");
  if (interest.status !== "pending") return actionError("not_pending");

  await db
    .update(interests)
    .set({ status: "declined", respondedAt: new Date() })
    .where(eq(interests.id, interest.id));

  const senderRows = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(eq(profiles.id, interest.senderProfileId))
    .limit(1);
  if (senderRows[0]) {
    await notify({
      userId: senderRows[0].userId,
      type: "interest_declined",
      titleBn: "আগ্রহ গৃহীত হয়নি",
      titleEn: "Interest declined",
      bodyBn: `${viewer.profile.displayName} এই মুহূর্তে আপনার আগ্রহ গ্রহণ করেননি।`,
      bodyEn: `${viewer.profile.displayName} did not accept your interest at this time.`,
      link: "/interests?tab=sent",
    });
  }

  revalidateSocial(interest.senderProfileId);
  return actionSuccess("interest_declined");
}

export async function withdrawInterestAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  const interestId = formData.get("interestId");
  if (typeof interestId !== "string") return actionError("invalid");

  const db = await getDb();
  const rows = await db.select().from(interests).where(eq(interests.id, interestId)).limit(1);
  const interest = rows[0];
  if (!interest || interest.senderProfileId !== viewer.profile.id) return actionError("not_found");
  if (interest.status !== "pending") return actionError("not_pending");

  await db
    .update(interests)
    .set({ status: "withdrawn", respondedAt: new Date() })
    .where(eq(interests.id, interest.id));

  revalidateSocial(interest.receiverProfileId);
  return actionSuccess("interest_withdrawn");
}

export async function toggleShortlistAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return actionError("unauthorized");
  const targetProfileId = formData.get("targetProfileId");
  const asProfileId = formData.get("profileId");
  if (typeof targetProfileId !== "string") return actionError("invalid");

  const viewer = await getCompletedViewer();
  let actingProfileId: string;
  let actingParty: ReturnType<typeof viewerDiscoveryParty> | null = null;

  if (typeof asProfileId === "string" && asProfileId.length > 0) {
    const access = await getProfileAccess(user.id, asProfileId);
    if (!access) return actionError("forbidden");
    if (!access.isOwner && !access.permissions.includes("shortlist")) return actionError("forbidden");
    if (!access.isOwner && access.profile.status === "suspended") return actionError("forbidden");
    actingProfileId = access.profile.id;
    if (viewer) {
      actingParty = {
        audience: access.profile.discoveryAudience ?? "undecided",
        verified: viewerDiscoveryParty(viewer).verified,
      };
    }
  } else {
    if (!viewer) return actionError("unauthorized");
    actingProfileId = viewer.profile.id;
    actingParty = viewerDiscoveryParty(viewer);
  }

  if (actingProfileId === targetProfileId) return actionError("self");
  const db = await getDb();
  const targetRows = await db
    .select({ id: profiles.id, status: profiles.status, visibility: profiles.visibility })
    .from(profiles)
    .where(eq(profiles.id, targetProfileId))
    .limit(1);
  const target = targetRows[0];
  if (!target || target.status !== "approved" || target.visibility === "hidden") {
    return actionError("not_found");
  }

  const existing = await db
    .select({ profileId: shortlists.profileId })
    .from(shortlists)
    .where(and(eq(shortlists.profileId, actingProfileId), eq(shortlists.targetProfileId, targetProfileId)))
    .limit(1);

  let shortlisted: boolean;
  if (existing.length > 0) {
    await db
      .delete(shortlists)
      .where(and(eq(shortlists.profileId, actingProfileId), eq(shortlists.targetProfileId, targetProfileId)));
    shortlisted = false;
  } else {
    if (
      actingParty &&
      !(await canPartyDiscoverProfile(actingParty, targetProfileId))
    ) {
      return actionError("not_found");
    }
    await db
      .insert(shortlists)
      .values({ profileId: actingProfileId, targetProfileId })
      .onConflictDoNothing();
    shortlisted = true;
  }

  revalidatePath("/shortlist");
  revalidatePath(`/shortlist/${actingProfileId}`);
  revalidatePath(`/profiles/${targetProfileId}`);
  revalidatePath("/home");
  revalidatePath("/discover");
  return { ok: true, code: shortlisted ? "shortlisted" : "unshortlisted" };
}

export async function hideProfileAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  const targetProfileId = formData.get("targetProfileId");
  if (typeof targetProfileId !== "string" || targetProfileId === viewer.profile.id) {
    return actionError("invalid");
  }
  const db = await getDb();
  await db
    .insert(hiddenProfiles)
    .values({ profileId: viewer.profile.id, hiddenProfileId: targetProfileId })
    .onConflictDoNothing();
  revalidateSocial(targetProfileId);
  revalidatePath(`/profiles/${targetProfileId}`);
  redirect("/home");
}

export async function blockProfileAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  const targetProfileId = formData.get("targetProfileId");
  if (typeof targetProfileId !== "string" || targetProfileId === viewer.profile.id) {
    return actionError("invalid");
  }
  const db = await getDb();
  const target = await db
    .select({ id: profiles.id, userId: profiles.userId })
    .from(profiles)
    .where(eq(profiles.id, targetProfileId))
    .limit(1);
  if (!target[0]) return actionError("not_found");

  await blockPair(viewer.profile.id, targetProfileId);
  revalidateSocial(targetProfileId);
  revalidatePath(`/profiles/${targetProfileId}`);
  redirect("/home");
}

export async function reportProfileAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");

  const parsed = reportSchema.safeParse({
    reportedProfileId: String(formData.get("reportedProfileId") ?? ""),
    category: String(formData.get("category") ?? ""),
    details: String(formData.get("details") ?? ""),
    reportedMessageId: formData.get("reportedMessageId")
      ? String(formData.get("reportedMessageId"))
      : undefined,
  });
  if (!parsed.success) return actionError("invalid");
  if (parsed.data.reportedProfileId === viewer.profile.id) return actionError("self");

  const db = await getDb();
  const target = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.id, parsed.data.reportedProfileId))
    .limit(1);
  if (!target[0]) return actionError("not_found");

  let reportedMessageId: string | null = null;
  if (parsed.data.reportedMessageId) {
    const messageRows = await db
      .select({ id: messages.id })
      .from(messages)
      .where(eq(messages.id, parsed.data.reportedMessageId))
      .limit(1);
    reportedMessageId = messageRows[0]?.id ?? null;
  }

  await db.insert(reports).values({
    reporterUserId: viewer.user.id,
    reporterProfileId: viewer.profile.id,
    reportedProfileId: target[0].id,
    reportedMessageId,
    category: parsed.data.category,
    details: parsed.data.details,
    status: "open",
  });

  await blockPair(viewer.profile.id, target[0].id);
  revalidateSocial(target[0].id);
  revalidatePath("/admin/reports");
  return actionSuccess("report_submitted");
}

export async function unblockProfileAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  const targetProfileId = formData.get("targetProfileId");
  if (typeof targetProfileId !== "string" || !targetProfileId) {
    return actionError("invalid");
  }
  const db = await getDb();
  await db
    .delete(blocks)
    .where(
      and(
        eq(blocks.blockerProfileId, viewer.profile.id),
        eq(blocks.blockedProfileId, targetProfileId),
      ),
    );
  revalidateSocial(targetProfileId);
  revalidatePath("/settings/blocked");
  return actionSuccess("unblocked");
}

export async function unhideProfileAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  const targetProfileId = formData.get("targetProfileId");
  if (typeof targetProfileId !== "string" || !targetProfileId) {
    return actionError("invalid");
  }
  const db = await getDb();
  await db
    .delete(hiddenProfiles)
    .where(
      and(
        eq(hiddenProfiles.profileId, viewer.profile.id),
        eq(hiddenProfiles.hiddenProfileId, targetProfileId),
      ),
    );
  revalidateSocial(targetProfileId);
  revalidatePath("/settings/blocked");
  return actionSuccess("unhidden");
}
