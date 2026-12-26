import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { consumeAuthToken } from "@/lib/password-auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token") || "";
  const row = await consumeAuthToken({ kind: "email_verify", token });
  if (!row) {
    return NextResponse.redirect(new URL("/login?error=invalid_or_expired_token", url.origin));
  }
  const db = await getDb();
  await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, row.userId));
  return NextResponse.redirect(new URL("/login?verified=email", url.origin));
}
