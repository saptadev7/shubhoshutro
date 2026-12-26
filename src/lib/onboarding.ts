/**
 * Single source of truth for where a signed-in member belongs.
 *
 * Order matters:
 * 1. Onboarding is not finished -> onboarding wizard (mobile OTP is NOT shown yet).
 * 2. Onboarding is finished but the mobile number is unverified -> verification step.
 * 3. Everything done -> member home.
 */
export type MemberEntryInput = {
  hasProfile: boolean;
  onboardingCompleted: boolean;
  phoneVerified: boolean;
};

export type MemberEntryPath = "/onboarding" | "/onboarding?step=verify-mobile" | "/home";

export function memberEntryPath(input: MemberEntryInput): MemberEntryPath {
  if (!input.hasProfile || !input.onboardingCompleted) return "/onboarding";
  if (!input.phoneVerified) return "/onboarding?step=verify-mobile";
  return "/home";
}
