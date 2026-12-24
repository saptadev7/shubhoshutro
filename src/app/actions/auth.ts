"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import {
  createSession,
  destroySession,
  getSessionUser,
  hasProfile,
  isDemoMode,
  requestOtp,
  verifyOtp,
} from "@/lib/auth";

export type RequestOtpActionResult =
  | { ok: true; phone: string; devCode?: string }
  | { ok: false; code: string };

export async function requestOtpAction(rawPhone: string): Promise<RequestOtpActionResult> {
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
