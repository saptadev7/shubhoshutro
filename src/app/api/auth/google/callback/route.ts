import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { profiles, users } from "@/db/schema";
import { createSession } from "@/lib/auth";
import { exchangeGoogleCode, verifyGoogleState } from "@/lib/google-auth";
import { memberEntryPath } from "@/lib/onboarding";
import { createAuthToken } from "@/lib/password-auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const error = url.searchParams.get("error");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  if (error || !code || !state) {
    return NextResponse.redirect(new URL("/login?error=google_cancelled", url.origin));
  }

  const verified = verifyGoogleState(state);
  if (!verified) {
    return NextResponse.redirect(new URL("/login?error=google_invalid_state", url.origin));
  }

  const profile = await exchangeGoogleCode(url.origin, code);
  if (!profile || !profile.email) {
    return NextResponse.redirect(new URL("/login?error=google_failed", url.origin));
  }

  const db = await getDb();
  const email = profile.email.toLowerCase();
  const now = new Date();

  let user =
    (
      await db
        .select()
        .from(users)
        .where(and(eq(users.googleId, profile.sub), isNull(users.deletedAt)))
        .limit(1)
    )[0] ?? null;

  if (!user) {
    const byEmail = (
      await db.select().from(users).where(and(eq(users.email, email), isNull(users.deletedAt))).limit(1)
    )[0];
    if (byEmail) {
      // Existing email/password account: do not auto-merge. Require ownership proof then link.
      const { token } = await createAuthToken({
        userId: byEmail.id,
        kind: "google_link",
        payload: JSON.stringify({ googleId: profile.sub, email, picture: profile.picture ?? null, emailVerified: !!profile.email_verified }),
        ttlMs: 15 * 60 * 1000,
      });
      return NextResponse.redirect(new URL(`/login?error=google_link_required&link=${encodeURIComponent(token)}`, url.origin));
    }
  }

  if (!user) {
    const [created] = await db
      .insert(users)
      .values({
        email,
        emailVerifiedAt: profile.email_verified ? now : null,
        googleId: profile.sub,
        avatarUrl: profile.picture ?? null,
        locale: "bn",
        lastActiveAt: now,
      })
      .returning();
    user = created;
  } else {
    await db.update(users).set({ lastActiveAt: now, avatarUrl: profile.picture ?? user.avatarUrl }).where(eq(users.id, user.id));
  }

  if (user.status !== "active") {
    return NextResponse.redirect(new URL("/login?error=account_blocked", url.origin));
  }

  await createSession(user.id, request.headers.get("user-agent"));
  const profileRows = await db
    .select({ onboardingCompletedAt: profiles.onboardingCompletedAt })
    .from(profiles)
    .where(eq(profiles.userId, user.id))
    .limit(1);
  const memberProfile = profileRows[0];
  const onboardingCompleted = Boolean(memberProfile?.onboardingCompletedAt);
  const destination =
    user.role === "admin" || user.role === "moderator"
      ? "/admin"
      : onboardingCompleted && user.phoneVerifiedAt && verified.next.startsWith("/")
        ? verified.next
        : memberEntryPath({
            hasProfile: Boolean(memberProfile),
            onboardingCompleted,
            phoneVerified: Boolean(user.phoneVerifiedAt),
          });
  return NextResponse.redirect(new URL(destination, url.origin));
}
