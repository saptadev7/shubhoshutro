import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { BrandMark, Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LoginForm } from "@/components/auth/login-form";
import { getSessionUser, isDemoMode } from "@/lib/auth";
import { isGoogleAuthConfigured } from "@/lib/google-auth";

export const metadata: Metadata = {
  title: "Log in",
};

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect(user.role === "member" ? "/home" : "/admin");

  const demoMode = isDemoMode();
  const googleEnabled = isGoogleAuthConfigured();
  const demoPhones = { member: false, male: false, admin: false };
  if (demoMode) {
    const db = await getDb();
    const rows = await db
      .select({ phone: users.phone, status: users.status })
      .from(users)
      .where(and(eq(users.status, "active")));
    const active = new Set(rows.map((row) => row.phone));
    demoPhones.member = active.has("9830000001");
    demoPhones.male = active.has("9830000011");
    demoPhones.admin = active.has("9000000000");
  }

  return (
    <div className="flex min-h-dvh flex-col bg-shankha">
      <div className="flex items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <BrandMark className="size-10 shrink-0 rounded-xl" />
          <Logo href="/login" variant="dark" className="w-32 sm:w-36" />
        </div>
        <LanguageSwitcher />
      </div>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 pb-10 pt-2 sm:px-0">
        <LoginForm demoMode={demoMode} demoPhones={demoPhones} googleEnabled={googleEnabled} />
      </main>
    </div>
  );
}
