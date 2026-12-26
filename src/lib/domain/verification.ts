import type { DiscoveryAudience, IdentityVerificationStatus } from "@/lib/domain/constants";

/** How often an undecided member who dismissed the reminder is reminded again. */
export const VERIFICATION_REMINDER_INTERVAL_DAYS = 7;
export const VERIFICATION_REMINDER_INTERVAL_MS = VERIFICATION_REMINDER_INTERVAL_DAYS * 24 * 60 * 60 * 1000;

export type VerificationHomeState = "none" | "prompt" | "pending" | "failed";

export type DiscoveryParty = {
  verified: boolean;
  audience: DiscoveryAudience;
};

/**
 * Two-way audience rule. Both members' stated visibility preferences must allow discovery.
 * - all_members / undecided viewers can see everyone whose own audience allows them.
 * - non_verified_only members only see non-verified members, and are only visible to non-verified members.
 * A member who has not chosen an audience stays discoverable normally (never auto-restricted).
 */
export function canDiscover(viewer: DiscoveryParty, target: DiscoveryParty): boolean {
  if (viewer.audience === "non_verified_only" && target.verified) return false;
  if (target.audience === "non_verified_only" && viewer.verified) return false;
  return true;
}

export function isIdentityVerified(input: {
  identityVerificationStatus?: IdentityVerificationStatus | null;
  aadhaarVerifiedAt?: Date | string | null;
}): boolean {
  return input.identityVerificationStatus === "verified" || Boolean(input.aadhaarVerifiedAt);
}

export function normalizeIdentityStatus(input: {
  identityVerificationStatus?: IdentityVerificationStatus | null;
  aadhaarVerifiedAt?: Date | string | null;
}): IdentityVerificationStatus {
  if (input.aadhaarVerifiedAt) return "verified";
  return input.identityVerificationStatus ?? "not_started";
}

/**
 * Decides what identity-verification surface (if any) appears on the home screen.
 * - Newly registered, not started, undecided: prompt once; after dismissal, only after 7 days.
 * - Explicit audience choice: never prompted again.
 * - Pending: status only, never a new prompt.
 * - Verified: nothing.
 * - Failed: status with retry.
 * - Feature disabled: nothing.
 */
export function getVerificationHomeState(input: {
  featureEnabled: boolean;
  status: IdentityVerificationStatus;
  audience: DiscoveryAudience;
  reminderDismissedAt: Date | null;
  now?: Date;
}): VerificationHomeState {
  if (!input.featureEnabled) return "none";
  if (input.status === "verified") return "none";
  if (input.status === "pending") return "pending";
  if (input.status === "failed") return "failed";
  if (input.audience !== "undecided") return "none";
  if (!input.reminderDismissedAt) return "prompt";
  const now = input.now ?? new Date();
  const elapsed = now.getTime() - input.reminderDismissedAt.getTime();
  return elapsed >= VERIFICATION_REMINDER_INTERVAL_MS ? "prompt" : "none";
}

export const IDENTITY_STATUS_LABELS: Record<IdentityVerificationStatus, { en: string; bn: string }> = {
  not_started: { en: "Not verified", bn: "যাচাই করা হয়নি" },
  pending: { en: "Verification pending", bn: "যাচাই প্রক্রিয়াধীন" },
  verified: { en: "Verified", bn: "যাচাই সম্পন্ন" },
  failed: { en: "Verification failed", bn: "যাচাই সম্পন্ন হয়নি" },
};

export const DISCOVERY_AUDIENCE_LABELS: Record<DiscoveryAudience, { en: string; bn: string }> = {
  undecided: { en: "Not chosen yet", bn: "এখনও ঠিক করা হয়নি" },
  all_members: { en: "Visible to all members", bn: "সব সদস্যের কাছে দৃশ্যমান" },
  non_verified_only: {
    en: "Visible only to members who are not Aadhaar-verified",
    bn: "শুধু যাঁরা আধার যাচাই করেননি তাঁদের কাছে দৃশ্যমান",
  },
};
