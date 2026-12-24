import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Check, MapPin, ShieldCheck } from "lucide-react";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LoginForm } from "@/components/auth/login-form";
import { getSessionUser, isDemoMode } from "@/lib/auth";
import { isGoogleAuthConfigured } from "@/lib/google-auth";
import { getI18n } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "Log in",
};

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect(user.role === "member" ? "/home" : "/admin");

  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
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
    <div className="grid min-h-dvh bg-shankha lg:grid-cols-[1.02fr_0.98fr]">
      <div className="flex flex-col px-5 py-6 sm:px-10 lg:px-14">
        <div className="flex items-center justify-between gap-4">
          <Logo href="/" variant="dark" className="w-36" />
          <LanguageSwitcher />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <LoginForm demoMode={demoMode} demoPhones={demoPhones} googleEnabled={googleEnabled} />
          <Link href="/" className="mt-8 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
            <ArrowLeft className="size-3.5" aria-hidden />
            {t.auth.backHome}
          </Link>
        </div>
      </div>

      <aside className="relative hidden overflow-hidden border-l border-line bg-ink p-10 text-shankha lg:flex lg:flex-col lg:justify-between">
        <div className="rule-grid pointer-events-none absolute inset-0 opacity-[0.08] invert" aria-hidden />
        <div className="relative flex items-center justify-between">
          <span className="inline-flex items-center gap-2 rounded-full border border-shankha/20 px-3 py-1.5 text-xs font-medium text-shankha/75">
            <MapPin className="size-3.5 text-mustard" aria-hidden />
            {t.landing.badge}
          </span>
        </div>

        <div className="relative my-10 max-w-lg">
          <p className="font-editorial text-4xl font-bold leading-[1.2] text-shankha">
            {isBn
              ? "দুইটি জীবন। একটি শহর। একটাই ভবিষ্যৎ।"
              : "Two lives. One city. A shared future."}
          </p>
          <p className="mt-5 text-base leading-relaxed text-shankha/65">
            {isBn
              ? "যেখানে বাঙালি পরিবারগুলো নিজেদের শহরে, নিজেদের ভাষায়, আস্থার সঙ্গে জীবনসঙ্গী খুঁজে পান।"
              : "Where Bengali families find a life partner for the city they call home — in their own language, with trust built in."}
          </p>

          <div className="mt-10 space-y-3">
            {[
              isBn ? "প্রতিটি প্রোফাইলে বর্তমান ও ভবিষ্যতের ঠিকানা" : "Every profile states where they live now and plan to settle",
              isBn ? "OTP দিয়ে ফোন যাচাই, মানুষের হাতে ছবি পর্যালোচনা" : "Phone verified by OTP, photos reviewed by people",
              isBn ? "আগ্রহ ও সম্মতির পরেই ফ্রি ব্যক্তিগত চ্যাট" : "Free private chat only after mutual interest",
              isBn ? "লঞ্চের সময় সব মূল সুবিধা সম্পূর্ণ বিনামূল্যে" : "Every essential feature free during launch",
            ].map((line) => (
              <div key={line} className="flex items-start gap-3 rounded-2xl border border-shankha/10 bg-shankha/[0.04] px-4 py-3">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-mustard text-ink">
                  <Check className="size-3" strokeWidth={3} aria-hidden />
                </span>
                <span className="text-sm leading-relaxed text-shankha/85">{line}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="relative flex items-center gap-2 text-xs text-shankha/50">
          <ShieldCheck className="size-4" aria-hidden />
          {isBn
            ? "শুভসূত্র কখনও ফোন করে OTP, পাসওয়ার্ড বা টাকা চায় না।"
            : "Shubhoshutro will never call to ask for OTPs, passwords or money."}
        </p>
      </aside>
    </div>
  );
}
