"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users, verifications } from "@/db/schema";
import { getViewer } from "@/lib/data/access";
import {
  getAadhaarConfigStatus,
  initiateUidaiAadhaarOtp,
  verifyUidaiAadhaarOtp,
} from "@/lib/aadhaar";

export type AadhaarRequestResult =
  | { ok: true; txnId: string; demoMode: boolean }
  | { ok: false; code: "unauthorized" | "already_verified" | "invalid_aadhaar" | "not_configured" | "provider_error" };

export type AadhaarVerifyResult =
  | { ok: true }
  | { ok: false; code: "unauthorized" | "invalid_otp" | "not_configured" | "provider_error" };

export async function requestAadhaarOtpAction(aadhaarInput: string): Promise<AadhaarRequestResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, code: "unauthorized" };
  if (viewer.user.aadhaarVerifiedAt) return { ok: false, code: "already_verified" };

  const status = getAadhaarConfigStatus();
  const res = await initiateUidaiAadhaarOtp(aadhaarInput);
  if (!res.ok) return res;
  return { ok: true, txnId: res.txnId, demoMode: !status.configured && status.demoMode };
}

export async function verifyAadhaarOtpAction(
  txnId: string,
  otp: string,
): Promise<AadhaarVerifyResult> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, code: "unauthorized" };

  const res = await verifyUidaiAadhaarOtp(txnId, otp);
  if (!res.ok) return res;

  const now = new Date();
  const db = await getDb();
  await db
    .update(users)
    .set({ aadhaarVerifiedAt: now })
    .where(eq(users.id, viewer.user.id));

  const existing = await db
    .select({ id: verifications.id })
    .from(verifications)
    .where(and(eq(verifications.profileId, viewer.profile.id), eq(verifications.type, "identity")))
    .limit(1);

  if (existing[0]) {
    await db
      .update(verifications)
      .set({ status: "approved", method: "UIDAI Aadhaar OTP", reviewedAt: now })
      .where(eq(verifications.id, existing[0].id));
  } else {
    await db.insert(verifications).values({
      profileId: viewer.profile.id,
      type: "identity",
      status: "approved",
      method: "UIDAI Aadhaar OTP",
      reviewedAt: now,
    });
  }

  revalidatePath("/profile/verification");
  revalidatePath("/profile");
  revalidatePath("/messages");
  return { ok: true };
}
