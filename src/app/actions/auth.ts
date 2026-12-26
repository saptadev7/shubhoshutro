"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { profiles, users } from "@/db/schema";
import {
  createSession,
  destroySession,
  getSessionUser,
  hasProfile,
  isDemoMode,
  linkPhoneWithOtp,
  requestEmailOtp,
  requestOtp,
  verifyEmailOtp,
  verifyOtp,
} from "@/lib/auth";
import { isValidIndianMobile, normalizedPhone } from "@/lib/format";
import { checkOtpIpRateLimit, verifyTurnstileToken } from "@/lib/abuse";
import { memberEntryPath } from "@/lib/onboarding";
import {
  createAuthToken,
  consumeAuthToken,
  findUserByEmail,
  hashPassword,
  isValidEmail,
  normalizeEmail,
  validatePassword,
  verifyPassword,
} from "@/lib/password-auth";
import { isEmailConfigured, sendTransactionalEmail } from "@/lib/email";

export type RequestOtpActionResult =
  | { ok: true; phone: string; devCode?: string }
  | { ok: false; code: string };

export async function requestOtpAction(
  rawPhone: string,
  turnstileToken?: string | null,
): Promise<RequestOtpActionResult> {
  if (!(await checkOtpIpRateLimit("phone_otp"))) {
    return { ok: false, code: "rate_limited" };
  }
  if (!(await verifyTurnstileToken(turnstileToken))) {
    return { ok: false, code: "captcha_failed" };
  }
  const result = await requestOtp(rawPhone);
  if (!result.ok) return { ok: false, code: result.code };
  return { ok: true, phone: result.phone, devCode: result.devCode };
}

export type VerifyOtpActionResult =
  | { ok: true; redirectTo: string }
  | { ok: false; code: string };

export async function verifyOtpAction(rawPhone: string, code: string): Promise<VerifyOtpActionResult> {
  const result = await verifyOtp(rawPhone, code);
  if (!result.ok) return { ok: false, code: result.code };
  return { ok: true, redirectTo: await postAuthRedirect(result.user.id, result.user.role) };
}

export async function demoLoginAction(kind: "member" | "male" | "admin"): Promise<{ ok: false; code: string } | void> {
  if (!isDemoMode()) return { ok: false, code: "demo_disabled" };
  const phone = kind === "admin" ? "9000000000" : kind === "male" ? "9830000011" : "9830000001";
  const db = await getDb();
  const rows = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
  const user = rows[0];
  if (!user || user.status !== "active") return { ok: false, code: "demo_unavailable" };

  await createSession(user.id, "demo");
  const profileExists = await hasProfile(user.id);
  if (user.role !== "member") redirect("/admin");
  redirect(profileExists ? "/home" : "/onboarding");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}

export async function logoutEverywhereAction(): Promise<void> {
  const user = await getSessionUser();
  if (user) {
    const { sessions } = await import("@/db/schema");
    const db = await getDb();
    await db.delete(sessions).where(eq(sessions.userId, user.id));
  }
  await destroySession();
  redirect("/login");
}

export async function requestPhoneLinkOtpAction(rawPhone: string): Promise<RequestOtpActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, code: "unauthorized" };
  if (!(await checkOtpIpRateLimit("phone_link_otp"))) {
    return { ok: false, code: "rate_limited" };
  }
  const phone = normalizedPhone(rawPhone);
  if (!isValidIndianMobile(phone)) return { ok: false, code: "invalid_phone" };

  const db = await getDb();
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.phone, phone), isNull(users.deletedAt)))
    .limit(1);
  if (existing[0] && existing[0].id !== user.id) {
    return { ok: false, code: "phone_in_use" };
  }

  const result = await requestOtp(phone);
  if (!result.ok) return { ok: false, code: result.code };
  return { ok: true, phone: result.phone, devCode: result.devCode };
}

export async function verifyPhoneLinkOtpAction(
  rawPhone: string,
  code: string,
): Promise<{ ok: true; phone: string } | { ok: false; code: string }> {
  const user = await getSessionUser();
  if (!user) return { ok: false, code: "unauthorized" };
  const result = await linkPhoneWithOtp(user.id, rawPhone, code);
  if (!result.ok) return { ok: false, code: result.code };
  revalidatePath("/settings");
  revalidatePath("/profile");
  revalidatePath("/messages");
  revalidatePath("/onboarding");
  return { ok: true, phone: result.phone };
}

export async function requestEmailOtpAction(
  rawEmail: string,
  turnstileToken?: string | null,
): Promise<{ ok: true; email: string; devCode?: string } | { ok: false; code: string }> {
  if (!(await checkOtpIpRateLimit("email_otp"))) {
    return { ok: false, code: "rate_limited" };
  }
  if (!(await verifyTurnstileToken(turnstileToken))) {
    return { ok: false, code: "captcha_failed" };
  }
  const result = await requestEmailOtp(rawEmail);
  if (!result.ok) return { ok: false, code: result.code };
  return { ok: true, email: result.email, devCode: result.devCode };
}

export async function verifyEmailOtpAction(
  rawEmail: string,
  code: string,
): Promise<VerifyOtpActionResult> {
  const result = await verifyEmailOtp(rawEmail, code);
  if (!result.ok) return { ok: false, code: result.code };
  return { ok: true, redirectTo: await postAuthRedirect(result.user.id, result.user.role) };
}

export type PasswordAuthResult =
  | { ok: true; redirectTo: string }
  | { ok: false; code: string };

async function postAuthRedirect(userId: string, role: string): Promise<string> {
  if (role !== "member") return "/admin";
  const db = await getDb();
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = rows[0];
  if (!user) return "/login";
  const profileRows = await db
    .select({ onboardingCompletedAt: profiles.onboardingCompletedAt })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);
  const profile = profileRows[0];
  return memberEntryPath({
    hasProfile: Boolean(profile),
    onboardingCompleted: Boolean(profile?.onboardingCompletedAt),
    phoneVerified: Boolean(user.phoneVerifiedAt),
  });
}

export async function registerWithPasswordAction(input: {
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<PasswordAuthResult> {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) return { ok: false, code: "invalid_email" };
  const pwError = validatePassword(input.password);
  if (pwError) return { ok: false, code: pwError };
  if (input.password !== input.confirmPassword) return { ok: false, code: "password_mismatch" };

  const db = await getDb();
  const existing = await findUserByEmail(email);
  if (existing) return { ok: false, code: "email_exists" };

  const passwordHash = hashPassword(input.password);
  const inserted = await db
    .insert(users)
    .values({
      email,
      passwordHash,
      locale: "bn",
      role: "member",
      status: "active",
      lastActiveAt: new Date(),
    })
    .returning();
  const user = inserted[0];
  if (!user) return { ok: false, code: "server_error" };

  // Send verification email (non-blocking for onboarding).
  try {
    if (isEmailConfigured()) {
      const { token } = await createAuthToken({ userId: user.id, kind: "email_verify", payload: email, ttlMs: 24 * 60 * 60 * 1000 });
      const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const url = `${base}/api/auth/verify-email?token=${encodeURIComponent(token)}`;
      await sendTransactionalEmail({
        to: email,
        subject: "Verify your Shubhoshutro email",
        text: `Welcome to Shubhoshutro. Verify your email by opening this link: ${url}\n\nIf you did not create this account, you can ignore this message.`,
      });
    }
  } catch (e) {
    console.error("email verification send failed", e);
  }

  await createSession(user.id);
  return { ok: true, redirectTo: "/onboarding" };
}

export async function loginWithPasswordAction(input: {
  email: string;
  password: string;
  linkToken?: string | null;
}): Promise<PasswordAuthResult> {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) return { ok: false, code: "invalid_credentials" };
  const db = await getDb();
  const user = await findUserByEmail(email);
  if (!user || user.status !== "active" || !verifyPassword(input.password, user.passwordHash)) {
    return { ok: false, code: "invalid_credentials" };
  }

  // If user came from Google sign-in with same email, link Google after password ownership proof.
  if (input.linkToken) {
    const row = await consumeAuthToken({ kind: "google_link", token: input.linkToken });
    if (row && row.userId === user.id && row.payload) {
      try {
        const payload = JSON.parse(row.payload) as { googleId?: string; picture?: string | null; emailVerified?: boolean };
        if (payload.googleId) {
          await db.update(users).set({
            googleId: payload.googleId,
            avatarUrl: payload.picture ?? user.avatarUrl,
            emailVerifiedAt: payload.emailVerified ? (user.emailVerifiedAt ?? new Date()) : user.emailVerifiedAt,
            lastActiveAt: new Date(),
          }).where(eq(users.id, user.id));
        }
      } catch (e) {
        console.error("google link consume failed", e);
      }
    }
  }

  await db.update(users).set({ lastActiveAt: new Date() }).where(eq(users.id, user.id));
  await createSession(user.id);
  return { ok: true, redirectTo: await postAuthRedirect(user.id, user.role) };
}

export async function forgotPasswordAction(input: { email: string }): Promise<{ ok: true } | { ok: false; code: string }> {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) return { ok: true }; // don't leak
  const user = await findUserByEmail(email);
  if (!user || !user.passwordHash) return { ok: true }; // don't leak
  try {
    if (isEmailConfigured()) {
      const { token } = await createAuthToken({ userId: user.id, kind: "password_reset", payload: email, ttlMs: 60 * 60 * 1000 });
      const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const url = `${base}/reset-password?token=${encodeURIComponent(token)}`;
      await sendTransactionalEmail({
        to: email,
        subject: "Reset your Shubhoshutro password",
        text: `Reset your Shubhoshutro password by opening this link: ${url}\n\nThis link expires in 1 hour. If you did not request this, ignore this message.`,
      });
    }
  } catch (e) {
    console.error("password reset send failed", e);
  }
  return { ok: true };
}

export async function resetPasswordAction(input: {
  token: string;
  password: string;
  confirmPassword: string;
}): Promise<PasswordAuthResult> {
  const pwError = validatePassword(input.password);
  if (pwError) return { ok: false, code: pwError };
  if (input.password !== input.confirmPassword) return { ok: false, code: "password_mismatch" };
  const row = await consumeAuthToken({ kind: "password_reset", token: input.token });
  if (!row) return { ok: false, code: "invalid_or_expired_token" };
  const db = await getDb();
  const passwordHash = hashPassword(input.password);
  await db.update(users).set({ passwordHash, lastActiveAt: new Date() }).where(eq(users.id, row.userId));
  await createSession(row.userId);
  const u = await db.select().from(users).where(eq(users.id, row.userId)).limit(1);
  return { ok: true, redirectTo: await postAuthRedirect(row.userId, u[0]?.role ?? "member") };
}

export async function getPostAuthRedirectAction(): Promise<string> {
  const user = await getSessionUser();
  if (!user) return "/login";
  return postAuthRedirect(user.id, user.role);
}

