"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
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
  const profileExists = await hasProfile(result.user.id);
  const redirectTo =
    result.user.role !== "member"
      ? "/admin"
      : profileExists
        ? "/home"
        : "/onboarding";
  return { ok: true, redirectTo };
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
  const profileExists = await hasProfile(result.user.id);
  const redirectTo =
    result.user.role !== "member" ? "/admin" : profileExists ? "/home" : "/onboarding";
  return { ok: true, redirectTo };
}
