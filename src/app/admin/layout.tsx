import Link from "next/link";
import { ArrowLeft, LogOut, ShieldCheck } from "lucide-react";
import { count, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { profilePhotos, profiles, reports, supportTickets, verifications } from "@/db/schema";
import { AdminNav } from "@/components/admin/admin-nav";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { logoutAction } from "@/app/actions/auth";
import { requireAdmin } from "@/lib/data/access";
import { getI18n } from "@/lib/i18n";
import { maskPhone } from "@/lib/format";

export const metadata = {
  title: "Shubhoshutro Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const { t } = await getI18n();
  const db = await getDb();

  const [pendingProfiles, pendingPhotos, pendingVerifications, openReports, openTickets] = await Promise.all([
    db.select({ value: count() }).from(profiles).where(eq(profiles.status, "pending")),
    db.select({ value: count() }).from(profilePhotos).where(eq(profilePhotos.status, "pending")),
    db.select({ value: count() }).from(verifications).where(eq(verifications.status, "pending")),
    db
      .select({ value: count() })
      .from(reports)
      .where(inArray(reports.status, ["open", "reviewing"])),
    db
      .select({ value: count() })
      .from(supportTickets)
      .where(inArray(supportTickets.status, ["open", "in_progress"])),
  ]);

  const counts = {
    profiles: pendingProfiles[0]?.value ?? 0,
    photos: pendingPhotos[0]?.value ?? 0,
    verifications: pendingVerifications[0]?.value ?? 0,
    reports: openReports[0]?.value ?? 0,
    support: openTickets[0]?.value ?? 0,
  };

  return (
    <div className="min-h-dvh bg-paper/50">
      <header className="sticky top-0 z-30 border-b border-line bg-shankha/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Logo href="/admin" variant="dark" className="w-32 shrink-0 sm:w-36" />
            <span className="hidden items-center gap-1.5 rounded-full border border-sindoor/25 bg-sindoor-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-sindoor sm:inline-flex">
              <ShieldCheck className="size-3" aria-hidden />
              {t.nav.admin}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/home"
              className="hidden items-center gap-1.5 text-xs font-medium text-muted hover:text-ink sm:inline-flex"
            >
              <ArrowLeft className="size-3.5" aria-hidden />
              {t.nav.backToApp}
            </Link>
            <LanguageSwitcher />
            <span className="hidden max-w-36 truncate rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-ink md:inline-block">
              {t.enums.role[user.role]} · {maskPhone(user.phone)}
            </span>
            <form action={logoutAction}>
              <button
                type="submit"
                aria-label={t.nav.signOut}
                title={t.nav.signOut}
                className="inline-flex size-9 items-center justify-center rounded-full border border-line bg-paper text-ink transition-colors hover:border-sindoor hover:text-sindoor"
              >
                <LogOut className="size-4" aria-hidden />
              </button>
            </form>
          </div>
        </div>
        <div className="mx-auto w-full max-w-7xl px-4 pb-3 sm:px-6 lg:px-8">
          <AdminNav counts={counts} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</main>
    </div>
  );
}
