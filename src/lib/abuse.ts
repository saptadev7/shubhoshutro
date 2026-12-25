import { headers } from "next/headers";

type Bucket = { count: number; resetAt: number };

const ipBuckets = new Map<string, Bucket>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS_PER_IP = 15;

export async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = h.get("x-real-ip")?.trim();
  return forwarded || realIp || "unknown";
}

/**
 * In-memory per-IP rate limiter for OTP endpoints.
 * Complements the database-backed per-phone/email rate limiter in src/lib/auth.ts.
 */
export async function checkOtpIpRateLimit(scope: string): Promise<boolean> {
  const ip = await getClientIp();
  if (ip === "unknown") return true;

  const key = `${scope}:${ip}`;
  const now = Date.now();
  const existing = ipBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    ipBuckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (existing.count >= MAX_REQUESTS_PER_IP) {
    return false;
  }
  existing.count += 1;
  return true;
}

export function isTurnstileConfigured(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY?.trim() && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim());
}

/**
 * Verifies a Cloudflare Turnstile token when TURNSTILE_SECRET_KEY is configured.
 * Returns true if Turnstile is not configured (so local/staging without keys works seamlessly).
 */
export async function verifyTurnstileToken(token?: string | null): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return true;
  if (!token?.trim()) return false;

  try {
    const ip = await getClientIp();
    const body = new URLSearchParams({
      secret,
      response: token.trim(),
      ...(ip !== "unknown" ? { remoteip: ip } : {}),
    });
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch {
    return false;
  }
}
