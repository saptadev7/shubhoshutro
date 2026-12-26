import "server-only";
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { authTokens, users } from "@/db/schema";

const TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const [scheme, salt, hash] = stored.split(":");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return "password_too_short";
  if (password.length > 128) return "password_too_long";
  return null;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function makeToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function createAuthToken(params: {
  userId: string;
  kind: "email_verify" | "password_reset" | "google_link";
  payload?: string | null;
  ttlMs?: number;
}) {
  const db = await getDb();
  const token = makeToken();
  const expiresAt = new Date(Date.now() + (params.ttlMs ?? TOKEN_TTL_MS));
  await db.insert(authTokens).values({
    userId: params.userId,
    kind: params.kind,
    tokenHash: hashToken(token),
    payload: params.payload ?? null,
    expiresAt,
  });
  return { token, expiresAt };
}

export async function consumeAuthToken(params: {
  kind: "email_verify" | "password_reset" | "google_link";
  token: string;
}) {
  const db = await getDb();
  const tokenHash = hashToken(params.token);
  const rows = await db
    .select()
    .from(authTokens)
    .where(
      and(
        eq(authTokens.kind, params.kind),
        eq(authTokens.tokenHash, tokenHash),
        isNull(authTokens.consumedAt),
        gt(authTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  await db
    .update(authTokens)
    .set({ consumedAt: new Date() })
    .where(eq(authTokens.id, row.id));
  return row;
}

export async function findUserByEmail(email: string) {
  const db = await getDb();
  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return rows[0] ?? null;
}
