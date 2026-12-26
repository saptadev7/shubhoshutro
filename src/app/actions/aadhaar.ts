"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { profiles, users, verifications } from "@/db/schema";
import {
  getAadhaarConfigStatus,
  initiateUidaiAadhaarOtp,
  verifyUidaiAadhaarOtp,
} from "@/lib/aadhaar";
import { actionError, actionSuccess, type ActionState } from "@/lib/action-state";
import { hasCompletedOnboarding, getViewer, type ViewerContext } from "@/lib/data/access";
import { isIdentityVerified } from "@/lib/domain/verification";

export type AadhaarRequestResult =
  | { ok: true; txnId: string; demoMode: boolean }
  | {
      ok: false;
      code:
        | "unauthorized"
        | "onboarding_incomplete"
        | "already_verified"
        | "invalid_aadhaar"
        | "consent_required"
        | "disabled"
        | "not_configured"
        | "provider_error";
    };

export type AadhaarVerifyResult =
  | { ok: true }
  | {
      ok: false;
      code:
        | "unauthorized"
        | "onboarding_incomplete"
        | "already_verified"
        | "invalid_otp"
        | "consent_required"
        | "disabled"
        | "not_configured"
        | "provider_error";
    };

type EligibleViewer =
  | { ok: false; error: "unauthorized" | "onboarding_incomplete" }
  | { ok: true; viewer: ViewerContext };

async function loadEligibleViewer(): Promise<EligibleViewer> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, error: "unauthorized" };
  if (!hasCompletedOnboarding(viewer.profile) || !viewer.user.phoneVerifiedAt) {
    return { ok: false, error: "onboarding_incomplete" };
  }
  return { ok: true, viewer };
}

async function markVerificationFailed(userId: string): Promise<void> {
  const db = await getDb();
  await db
    .update(users)
    .set({ identityVerificationStatus: "failed", identityVerificationUpdatedAt: new Date() })
    .where(eq(users.id, userId));
}

export async function requestAadhaarOtpAction(
  aadhaarInput: string,
  consentGiven: boolean,
): Promise<AadhaarRequestResult> {
  const eligible = await loadEligibleViewer();
  if (!eligible.ok) return { ok: false, code: eligible.error };
  const { viewer } = eligible;
  if (isIdentityVerified(viewer.user)) return { ok: false, code: "already_verified" };
  if (!consentGiven) return { ok: false, code: "consent_required" };

  const status = getAadhaarConfigStatus();
  if (!status.enabled) return { ok: false, code: "disabled" };

  const res = await initiateUidaiAadhaarOtp(aadhaarInput);
  if (!res.ok) {
    if (res.code === "provider_error") await markVerificationFailed(viewer.user.id);
    return { ok: false, code: res.code };
  }

  const now = new Date();
  const db = await getDb();
  await db
    .update(users)
    .set({
      identityVerificationStatus: "pending",
      identityVerificationConsentAt: now,
      identityVerificationUpdatedAt: now,
    })
    .where(eq(users.id, viewer.user.id));

  return { ok: true, txnId: res.txnId, demoMode: status.demoMode };
}

export async function verifyAadhaarOtpAction(
  txnId: string,
  otp: string,
  consentGiven: boolean,
): Promise<AadhaarVerifyResult> {
  const eligible = await loadEligibleViewer();
  if (!eligible.ok) return { ok: false, code: eligible.error };
  const { viewer } = eligible;
  if (isIdentityVerified(viewer.user)) return { ok: false, code: "already_verified" };
  if (!consentGiven || !viewer.user.identityVerificationConsentAt) {
    return { ok: false, code: "consent_required" };
  }

  const status = getAadhaarConfigStatus();
  const res = await verifyUidaiAadhaarOtp(txnId, otp);
  if (!res.ok) {
    if (res.code === "provider_error") await markVerificationFailed(viewer.user.id);
    return { ok: false, code: res.code };
  }

  const now = new Date();
  const db = await getDb();
  await db
    .update(users)
    .set({
      aadhaarVerifiedAt: now,
      identityVerificationStatus: "verified",
      identityVerificationUpdatedAt: now,
      identityVerificationConsentAt: viewer.user.identityVerificationConsentAt ?? now,
    })
    .where(eq(users.id, viewer.user.id));

  const method = status.demoMode ? "UIDAI Aadhaar OTP (demo)" : "UIDAI Aadhaar OTP";
  const existing = await db
    .select({ id: verifications.id })
    .from(verifications)
    .where(and(eq(verifications.profileId, viewer.profile.id), eq(verifications.type, "identity")))
    .limit(1);

  if (existing[0]) {
    await db
      .update(verifications)
      .set({ status: "approved", method, reviewedAt: now })
      .where(eq(verifications.id, existing[0].id));
  } else {
    await db.insert(verifications).values({
      profileId: viewer.profile.id,
      type: "identity",
      status: "approved",
      method,
      reviewedAt: now,
    });
  }

  for (const path of ["/home", "/profile", "/profile/verification", "/discover", "/messages"]) {
    revalidatePath(path);
  }
  return { ok: true };
}

/**
 * "এখন নয়" without choosing yet: remember the dismissal for 7 days and keep the audience undecided.
 * Never changes visibility and never auto-restricts the member.
 */
export async function dismissVerificationReminderAction(): Promise<ActionState> {
  const eligible = await loadEligibleViewer();
  if (!eligible.ok) return actionError(eligible.error);
  const { viewer } = eligible;

  const now = new Date();
  const db = await getDb();
  const updates =
    viewer.profile.discoveryAudience === "undecided"
      ? { verificationReminderDismissedAt: now, updatedAt: now }
      : { updatedAt: now };
  await db.update(profiles).set(updates).where(eq(profiles.id, viewer.profile.id));

  revalidatePath("/home");
  revalidatePath("/profile/verification");
  return actionSuccess("reminder_dismissed");
}

/**
 * Explicit, reversible visibility preference. Never inferred from verification status.
 * - all_members: visible to everyone, can discover everyone.
 * - non_verified_only: visible to (and can discover) members who are not Aadhaar-verified.
 */
export async function chooseDiscoveryAudienceAction(choice: string): Promise<ActionState> {
  const eligible = await loadEligibleViewer();
  if (!eligible.ok) return actionError(eligible.error);
  if (choice !== "all_members" && choice !== "non_verified_only") return actionError("invalid");
  const { viewer } = eligible;

  const now = new Date();
  const db = await getDb();
  await db
    .update(profiles)
    .set({
      discoveryAudience: choice,
      verificationChoiceMadeAt: now,
      verificationReminderDismissedAt: null,
      updatedAt: now,
    })
    .where(eq(profiles.id, viewer.profile.id));

  for (const path of ["/home", "/profile", "/profile/verification", "/discover", "/settings/privacy"]) {
    revalidatePath(path);
  }
  return actionSuccess(choice === "all_members" ? "audience_all_members" : "audience_non_verified_only");
}
