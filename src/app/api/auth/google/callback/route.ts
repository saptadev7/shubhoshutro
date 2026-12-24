import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { createSession, hasProfile } from "@/lib/auth";
import { exchangeGoogleCode, verifyGoogleState } from "@/lib/google-auth";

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
      // Link Google to an existing account (email match).
      const [updated] = await db
        .update(users)
        .set({
          googleId: profile.sub,
          emailVerifiedAt: profile.email_verified ? now : byEmail.emailVerifiedAt,
          avatarUrl: profile.picture ?? byEmail.avatarUrl,
          lastActiveAt: now,
        })
        .where(eq(users.id, byEmail.id))
        .returning();
      user = updated;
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
  }

  if (user.status !== "active") {
    return NextResponse.redirect(new URL("/login?error=account_blocked", url.origin));
  }

  await createSession(user.id, request.headers.get("user-agent"));
  const profileExists = await hasProfile(user.id);
  const destination = user.role === "admin" || user.role === "moderator"
    ? "/admin"
    : profileExists
      ? (verified.next.startsWith("/") ? verified.next : "/home")
      : "/onboarding";
  return NextResponse.redirect(new URL(destination, url.origin));
}
