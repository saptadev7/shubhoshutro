/**
 * Single source of truth for where a signed-in member belongs.
 *
 * Order matters:
 * 1. Onboarding is not finished -> onboarding wizard.
 * 2. Onboarding is finished -> member home (phone verification is optional/non-blocking).
 */
export type MemberEntryInput = {
  hasProfile: boolean;
  onboardingCompleted: boolean;
  phoneVerified: boolean;
};

export type MemberEntryPath = "/onboarding" | "/onboarding?step=verify-mobile" | "/home";

export function memberEntryPath(input: MemberEntryInput): MemberEntryPath {
  if (!input.hasProfile || !input.onboardingCompleted) return "/onboarding";
  return "/home";
}
