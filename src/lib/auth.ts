import "server-only";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { otpCodes, profiles, sessions, users } from "@/db/schema";
import type { Locale, UserRole, UserStatus } from "@/lib/domain/constants";
import { normalizedPhone, isValidIndianMobile } from "@/lib/format";
import { isSmsConfigured, sendOtpSms } from "@/lib/sms";

export const SESSION_COOKIE = "ss_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_RESEND_MS = 30 * 1000;
const OTP_WINDOW_MS = 15 * 60 * 1000;
const OTP_MAX_PER_WINDOW = 5;
const OTP_MAX_ATTEMPTS = 5;

export type SessionUser = {
  id: string;
  phone: string | null;
  phoneVerifiedAt: Date | null;
  email: string | null;
  googleId: string | null;
  role: UserRole;
  status: UserStatus;
  locale: Locale;
  createdAt: Date;
};

export type OtpRequestResult =
  | { ok: true; devCode?: string; phone: string }
  | { ok: false; code: "invalid_phone" | "rate_limited" | "sms_not_configured" | "sms_failed" };

export type OtpVerifyResult =
  | { ok: true; user: SessionUser; hasProfile: boolean }
  | { ok: false; code: "invalid_otp" | "rate_limited" | "invalid_phone" };

function secret(): string {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be set in production.");
  }
  return "shubhoshutro-local-development-secret-change-me";
}

export function isDemoMode(): boolean {
  if (process.env.DEMO_MODE === "true") return true;
  if (process.env.DEMO_MODE === "false") return false;
  return process.env.NODE_ENV !== "production";
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function hashCode(phone: string, code: string): string {
  return createHmac("sha256", secret()).update(`${phone}:${code}`).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  try {
    const left = Buffer.from(a, "hex");
    const right = Buffer.from(b, "hex");
    return left.length === right.length && timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

export async function createSession(userId: string, userAgent?: string | null): Promise<void> {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(sessions).values({
    tokenHash: hashToken(token),
    userId,
    expiresAt,
    userAgent: userAgent?.slice(0, 250) ?? null,
  });

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  }
  store.delete(SESSION_COOKIE);
}

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const tokenHash = hashToken(token);
  const rows = await db
    .select({
      id: users.id,
      phone: users.phone,
      phoneVerifiedAt: users.phoneVerifiedAt,
      email: users.email,
      googleId: users.googleId,
      role: users.role,
      status: users.status,
      locale: users.locale,
      createdAt: users.createdAt,
      expiresAt: sessions.expiresAt,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.tokenHash, tokenHash))
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  if (row.expiresAt.getTime() <= Date.now() || row.status !== "active") return null;

  return {
    id: row.id,
    phone: row.phone,
    phoneVerifiedAt: row.phoneVerifiedAt,
    email: row.email,
    googleId: row.googleId,
    role: row.role,
    status: row.status,
    locale: row.locale,
    createdAt: row.createdAt,
  };
});

/** Returns the current user, or null. */
export async function getOptionalUser(): Promise<SessionUser | null> {
  return getSessionUser();
}

export async function requestOtp(rawPhone: string): Promise<OtpRequestResult> {
  const phone = normalizedPhone(rawPhone);
  if (!isValidIndianMobile(phone)) return { ok: false, code: "invalid_phone" };

  const db = await getDb();
  const windowStart = new Date(Date.now() - OTP_WINDOW_MS);
  const recent = await db
    .select({ createdAt: otpCodes.createdAt })
    .from(otpCodes)
    .where(and(eq(otpCodes.phone, phone), gt(otpCodes.createdAt, windowStart)))
    .orderBy(desc(otpCodes.createdAt))
    .limit(OTP_MAX_PER_WINDOW + 1);

  if (recent.length >= OTP_MAX_PER_WINDOW) return { ok: false, code: "rate_limited" };
  if (recent[0] && Date.now() - recent[0].createdAt.getTime() < OTP_RESEND_MS) {
    return { ok: false, code: "rate_limited" };
  }

  const demo = isDemoMode();
  if (!demo && !isSmsConfigured()) {
    return { ok: false, code: "sms_not_configured" };
  }

  const code = demo
    ? process.env.DEMO_OTP_CODE && /^\d{6}$/.test(process.env.DEMO_OTP_CODE)
      ? process.env.DEMO_OTP_CODE
      : "123456"
    : String(randomInt(100000, 1000000));

  if (!demo) {
    const sent = await sendOtpSms(phone, code);
    if (!sent) return { ok: false, code: "sms_failed" };
  }

  await db.insert(otpCodes).values({
    phone,
    codeHash: hashCode(phone, code),
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  });

  // Opportunistic cleanup keeps the table small without a scheduled job.
  if (Math.random() < 0.1) {
    await db
      .delete(otpCodes)
      .where(sql`${otpCodes.expiresAt} < now() - interval '1 day'`);
  }

  return demo ? { ok: true, phone, devCode: code } : { ok: true, phone };
}

export async function verifyOtp(rawPhone: string, rawCode: string): Promise<OtpVerifyResult> {
  const phone = normalizedPhone(rawPhone);
  const code = rawCode.replace(/\D/g, "");
  if (!isValidIndianMobile(phone)) return { ok: false, code: "invalid_phone" };
  if (code.length !== 6) return { ok: false, code: "invalid_otp" };

  const db = await getDb();
  const rows = await db
    .select()
    .from(otpCodes)
    .where(
      and(
        eq(otpCodes.phone, phone),
        isNull(otpCodes.consumedAt),
        gt(otpCodes.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(otpCodes.createdAt))
    .limit(1);

  const otp = rows[0];
  if (!otp) return { ok: false, code: "invalid_otp" };
  if (otp.attempts >= OTP_MAX_ATTEMPTS) return { ok: false, code: "rate_limited" };

  if (!safeEqualHex(otp.codeHash, hashCode(phone, code))) {
    await db
      .update(otpCodes)
      .set({ attempts: otp.attempts + 1 })
      .where(eq(otpCodes.id, otp.id));
    return { ok: false, code: "invalid_otp" };
  }

  await db
    .update(otpCodes)
    .set({ consumedAt: new Date() })
    .where(eq(otpCodes.id, otp.id));

  const existing = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
  const now = new Date();
  let user = existing[0];

  if (!user) {
    const inserted = await db
      .insert(users)
      .values({ phone, phoneVerifiedAt: now, locale: "bn", lastActiveAt: now })
      .returning();
    user = inserted[0];
  } else if (user.status !== "active") {
    return { ok: false, code: "rate_limited" };
  } else {
    await db
      .update(users)
      .set({ phoneVerifiedAt: now, lastActiveAt: now })
      .where(eq(users.id, user.id));
  }

  await createSession(user.id);
  return {
    ok: true,
    hasProfile: false,
    user: {
      id: user.id,
      phone: user.phone,
      phoneVerifiedAt: now,
      email: user.email ?? null,
      googleId: user.googleId ?? null,
      role: user.role,
      status: user.status,
      locale: user.locale,
      createdAt: user.createdAt,
    },
  };
}

export async function hasProfile(userId: string): Promise<boolean> {
  const db = await getDb();
  const rows = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);
  return rows.length > 0;
}
