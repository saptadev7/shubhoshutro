"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { nanoid } from "nanoid";
import { getDb } from "@/db";
import { biodataShareTokens } from "@/db/schema";
import { actionError, actionSuccess, type ActionState } from "@/lib/action-state";
import { getViewer } from "@/lib/data/access";
import { defaultBiodataExpiry } from "@/lib/domain/biodata-share";

export async function createBiodataShareLinkAction(
  _prevState: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  void _prevState;
  void _formData;
  const viewer = await getViewer();
  if (!viewer) return actionError("unauthorized");

  const db = await getDb();
  const now = new Date();

  // Revoke any previous active tokens so there is one clean active link at a time.
  await db
    .update(biodataShareTokens)
    .set({ revokedAt: now })
    .where(and(eq(biodataShareTokens.profileId, viewer.profile.id), isNull(biodataShareTokens.revokedAt)));

  const token = nanoid(24);
  await db.insert(biodataShareTokens).values({
    profileId: viewer.profile.id,
    token,
    expiresAt: defaultBiodataExpiry(now),
  });

  revalidatePath("/profile/biodata");
  return actionSuccess("share_created");
}

export async function revokeBiodataShareLinkAction(
  _prevState: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  void _prevState;
  void _formData;
  const viewer = await getViewer();
  if (!viewer) return actionError("unauthorized");

  const db = await getDb();
  await db
    .update(biodataShareTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(biodataShareTokens.profileId, viewer.profile.id), isNull(biodataShareTokens.revokedAt)));

  revalidatePath("/profile/biodata");
  return actionSuccess("share_revoked");
}
