"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getOptionalUser } from "@/lib/auth";
import { LOCALE_COOKIE, parseLocale } from "@/lib/i18n";
import { safeRedirectPath } from "@/lib/utils";

export async function changeLocaleAction(formData: FormData): Promise<void> {
  const locale = parseLocale(String(formData.get("locale") ?? ""));
  const next = safeRedirectPath(formData.get("next"), "/");
  const store = await cookies();
  store.set(LOCALE_COOKIE, locale, {
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  const user = await getOptionalUser();
  if (user) {
    const db = await getDb();
    await db.update(users).set({ locale }).where(eq(users.id, user.id));
  }

  redirect(next);
}
