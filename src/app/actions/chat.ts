"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { connections, conversations } from "@/db/schema";
import { getCompletedViewer } from "@/lib/data/access";
import { getConversationAccess } from "@/lib/data/chat";
import { notify } from "@/lib/data/notify";
import { actionError, actionSuccess, type ActionState } from "@/lib/action-state";

function revalidateChat(conversationId: string) {
  revalidatePath("/messages");
  revalidatePath(`/messages/${conversationId}`);
  revalidatePath("/notifications");
  revalidatePath("/interests");
}

export async function unmatchAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  const conversationId = formData.get("conversationId");
  if (typeof conversationId !== "string") return actionError("invalid");

  const access = await getConversationAccess(conversationId, viewer.profile.id);
  if (!access) return actionError("not_found");
  if (!access.active) return actionError("conversation_ended");

  const db = await getDb();
  await db
    .update(connections)
    .set({
      status: "unmatched",
      endedAt: new Date(),
      endedByProfileId: viewer.profile.id,
    })
    .where(eq(connections.id, access.connection.id));

  await notify({
    userId: access.otherUserId,
    type: "system",
    titleBn: "সংযোগ বন্ধ হয়েছে",
    titleEn: "Connection closed",
    bodyBn: `${viewer.profile.displayName} এই কথোপকথন বন্ধ করেছেন।`,
    bodyEn: `${viewer.profile.displayName} has closed this conversation.`,
    link: `/messages/${conversationId}`,
  });

  revalidateChat(conversationId);
  return actionSuccess("unmatched");
}

export async function toggleMuteAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getCompletedViewer();
  if (!viewer) return actionError("unauthorized");
  const conversationId = formData.get("conversationId");
  if (typeof conversationId !== "string") return actionError("invalid");

  const access = await getConversationAccess(conversationId, viewer.profile.id);
  if (!access) return actionError("not_found");
  if (!access.active) return actionError("conversation_ended");

  const db = await getDb();
  const currentMuted = access.selfIsA
    ? access.conversation.mutedByA
    : access.conversation.mutedByB;
  const nextMuted = !currentMuted;

  await db
    .update(conversations)
    .set(access.selfIsA ? { mutedByA: nextMuted } : { mutedByB: nextMuted })
    .where(eq(conversations.id, conversationId));

  revalidateChat(conversationId);
  return { ok: true, code: nextMuted ? "muted" : "unmuted" };
}
