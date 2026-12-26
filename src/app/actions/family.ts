"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { familyActivityLogs, managerInvites, profileManagers, profiles, shortlists } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { getProfileAccess, getViewer } from "@/lib/data/access";
import { notify } from "@/lib/data/notify";
import { actionError, actionSuccess, type ActionState } from "@/lib/action-state";
import { MANAGER_PERMISSIONS, type ManagerPermission } from "@/lib/domain/constants";

const INVITE_TTL_MS = 24 * 60 * 60 * 1000;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateInviteCode(): string {
  const bytes = randomBytes(8);
  let raw = "";
  for (const byte of bytes) raw += ALPHABET[byte % ALPHABET.length];
  return `FAM-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

function hashCode(code: string): string {
  return createHash("sha256").update(code.trim().toUpperCase()).digest("hex");
}

function normalizeCode(input: string): string {
  const cleaned = input.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned.length === 11 && cleaned.startsWith("FAM")) {
    return `FAM-${cleaned.slice(3, 7)}-${cleaned.slice(7, 11)}`;
  }
  return input.trim().toUpperCase();
}

function cleanPermissions(values: unknown): ManagerPermission[] {
  const list = Array.isArray(values) ? values : [];
  const result = list.filter((value): value is ManagerPermission =>
    (MANAGER_PERMISSIONS as readonly string[]).includes(String(value)),
  );
  return result.length > 0 ? Array.from(new Set(result)) : ["edit_profile", "shortlist"];
}

export type InviteActionResult = {
  ok: boolean;
  code?: string;
  inviteCode?: string;
  message?: string;
};

export async function createManagerInviteAction(
  rawPermissions: ManagerPermission[],
): Promise<InviteActionResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, code: "unauthorized" };
  if (viewer.profile.status === "suspended") return { ok: false, code: "forbidden" };

  const permissions = cleanPermissions(rawPermissions);
  const code = generateInviteCode();
  const db = await getDb();
  await db.insert(managerInvites).values({
    profileId: viewer.profile.id,
    codeHash: hashCode(code),
    createdByUserId: viewer.user.id,
    permissions,
    expiresAt: new Date(Date.now() + INVITE_TTL_MS),
  });

  revalidatePath("/family");
  return { ok: true, code: "invite_ready", inviteCode: code };
}

export async function revokeManagerAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const viewer = await getViewer();
  if (!viewer) return actionError("unauthorized");
  const managerRowId = formData.get("managerId");
  if (typeof managerRowId !== "string") return actionError("invalid");

  const db = await getDb();
  const rows = await db
    .select()
    .from(profileManagers)
    .where(
      and(eq(profileManagers.id, managerRowId), eq(profileManagers.profileId, viewer.profile.id)),
    )
    .limit(1);
  if (!rows[0]) return actionError("not_found");

  await db
    .update(profileManagers)
    .set({ status: "revoked", revokedAt: new Date() })
    .where(eq(profileManagers.id, managerRowId));

  revalidatePath("/family");
  return actionSuccess("access_revoked");
}

export async function redeemManagerInviteAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return actionError("unauthorized");
  const rawCode = formData.get("code");
  if (typeof rawCode !== "string" || rawCode.trim().length < 8) return actionError("invalid_code");

  const code = normalizeCode(rawCode);
  const db = await getDb();
  const rows = await db
    .select()
    .from(managerInvites)
    .where(
      and(
        eq(managerInvites.codeHash, hashCode(code)),
        isNull(managerInvites.usedAt),
        gt(managerInvites.expiresAt, new Date()),
      ),
    )
    .limit(1);
  const invite = rows[0];
  if (!invite) return actionError("invalid_code");

  const profileRows = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, invite.profileId))
    .limit(1);
  const profile = profileRows[0];
  if (!profile) return actionError("invalid_code");
  if (profile.userId === user.id) return actionError("owner_cannot_redeem");

  const existingRows = await db
    .select()
    .from(profileManagers)
    .where(
      and(
        eq(profileManagers.profileId, invite.profileId),
        eq(profileManagers.managerUserId, user.id),
      ),
    )
    .limit(1);
  const existing = existingRows[0];
  if (existing?.status === "active") return actionError("already_manager");

  const now = new Date();
  await db.transaction(async (tx) => {
    if (existing) {
      await tx
        .update(profileManagers)
        .set({
          status: "active",
          permissions: invite.permissions,
          consentRecordedAt: now,
          revokedAt: null,
        })
        .where(eq(profileManagers.id, existing.id));
    } else {
      await tx.insert(profileManagers).values({
        profileId: invite.profileId,
        managerUserId: user.id,
        permissions: invite.permissions,
        status: "active",
        consentRecordedAt: now,
      });
    }
    await tx
      .update(managerInvites)
      .set({ usedAt: now })
      .where(eq(managerInvites.id, invite.id));
  });

  // Supporter accounts may have no matrimonial profile of their own.
  const ownProfile = await db
    .select({ displayName: profiles.displayName })
    .from(profiles)
    .where(eq(profiles.userId, user.id))
    .limit(1);
  const managerName = ownProfile[0]?.displayName ?? "পরিবারের সদস্য";

  await notify({
    userId: profile.userId,
    type: "system",
    titleBn: "পরিবারের অ্যাক্সেস চালু হয়েছে",
    titleEn: "Family access activated",
    bodyBn: `${managerName} এখন আপনার প্রোফাইল পরিচালনায় সাহায্য করতে পারবেন।`,
    bodyEn: `${managerName} can now help manage your profile.`,
    link: "/family",
  });

  revalidatePath("/family");
  revalidatePath(`/family/members/${invite.profileId}/edit`);
  return actionSuccess("access_granted");
}

export async function removeManagedShortlistAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return actionError("unauthorized");
  const profileId = formData.get("profileId");
  const targetProfileId = formData.get("targetProfileId");
  if (typeof profileId !== "string" || typeof targetProfileId !== "string") {
    return actionError("invalid");
  }
  const access = await getProfileAccess(user.id, profileId);
  if (!access || !access.permissions.includes("shortlist")) return actionError("forbidden");

  const db = await getDb();
  await db
    .delete(shortlists)
    .where(and(eq(shortlists.profileId, profileId), eq(shortlists.targetProfileId, targetProfileId)));

  await db.insert(familyActivityLogs).values({
    profileId,
    actorUserId: user.id,
    action: "removed_shortlist",
    details: targetProfileId,
  });

  revalidatePath("/family");
  revalidatePath(`/family/members/${profileId}/shortlist`);
  revalidatePath("/shortlist");
  return actionSuccess("shortlist_removed");
}
