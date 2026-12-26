"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useFormStatus } from "react-dom";
import { Suspense, type ReactNode } from "react";
import { NavigationProgress } from "@/components/app/navigation-progress";
import {
  Bell,
  Bookmark,
  Compass,
  Home,
  Inbox,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Search,
  Settings,
  ShieldCheck,
  UserRound,
  UsersRound,
} from "lucide-react";
import { Logo, BrandMark } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { logoutAction } from "@/app/actions/auth";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export type ShellViewer = {
  profileId: string;
  displayName: string;
  age: number;
  locality: string;
  completeness: number;
  photoId: string | null;
  status: string;
} | null;

type NavItem = { href: string; label: string; icon: React.ElementType; badge?: number };

function LogoutButton({ compact = false }: { compact?: boolean }) {
  const { pending } = useFormStatus();
  const { t } = useI18n();
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        "inline-flex items-center gap-2 text-xs font-medium text-muted transition-colors hover:text-sindoor disabled:opacity-50",
        compact && "justify-center",
      )}
      title={t.nav.signOut}
    >
      <LogOut className="size-4" aria-hidden />
      {!compact ? t.nav.signOut : null}
    </button>
  );
}

function BottomNavLink({
  href,
  label,
  icon: Icon,
  badge,
}: {
  href: string;
  label: string;
  icon: React.ElementType;
  badge?: number;
}) {
  const pathname = usePathname();
  const active =
    href === "/profile"
      ? pathname === "/profile" || (pathname.startsWith("/profile/") && !pathname.startsWith("/profiles/"))
      : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      className={cn(
        "relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 py-1.5 text-[11px] font-semibold leading-none transition-transform active:scale-95",
        active ? "text-ink" : "text-muted",
      )}
      aria-current={active ? "page" : undefined}
    >
      <span
        className={cn(
          "relative flex h-8 w-14 items-center justify-center rounded-full transition-colors",
          active ? "bg-mustard shadow-[inset_0_0_0_1px_#080808]" : "hover:bg-paper",
        )}
      >
        <Icon className="size-[19px]" strokeWidth={active ? 2.4 : 1.9} aria-hidden />
        {badge && badge > 0 ? (
          <span className="absolute right-1.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full border border-shankha bg-sindoor px-1 text-[9px] font-bold text-white">
            {badge > 9 ? "9+" : badge}
          </span>
        ) : null}
      </span>
      <span className={cn("truncate max-w-[68px]", active && "font-bold")}>{label}</span>
    </Link>
  );
}

export function AppShell({
  children,
  viewer,
  phone,
  isStaff,
  counts,
}: {
  children: ReactNode;
  viewer: ShellViewer;
  phone: string | null;
  isStaff: boolean;
  counts: { interests: number; notifications: number; chats: number };
}) {
  const { t } = useI18n();
  const pathname = usePathname();

  const primaryNav: NavItem[] = [
    { href: "/home", label: t.nav.home, icon: Home },
    { href: "/discover", label: t.nav.search, icon: Search },
    { href: "/interests", label: t.nav.interests, icon: Inbox, badge: counts.interests },
    { href: "/messages", label: t.nav.chats, icon: MessageCircle, badge: counts.chats },
    { href: "/shortlist", label: t.nav.shortlist, icon: Bookmark },
    { href: "/notifications", label: t.nav.notifications, icon: Bell, badge: counts.notifications },
    { href: "/profile", label: t.nav.myProfile, icon: UserRound },
  ];

  const secondaryNav: NavItem[] = [
    { href: "/family", label: t.nav.family, icon: UsersRound },
    { href: "/safety", label: t.nav.safety, icon: ShieldCheck },
    { href: "/settings", label: t.nav.settings, icon: Settings },
  ];

  const isActive = (href: string) => {
    if (href === "/profile") {
      return pathname === "/profile" || (pathname.startsWith("/profile/") && !pathname.startsWith("/profiles/"));
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-dvh bg-paper/50">
      <Suspense fallback={null}>
        <NavigationProgress />
      </Suspense>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-68 flex-col border-r border-line bg-shankha lg:flex">
        <div className="flex h-18 shrink-0 items-center border-b border-line px-6">
          <Logo href="/home" variant="dark" className="w-38" />
        </div>
        <nav className="flex-1 overflow-y-auto px-3.5 py-5" aria-label={t.common.menu}>
          <ul className="space-y-1">
            {primaryNav.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                      active ? "bg-ink text-shankha" : "text-ink/75 hover:bg-paper hover:text-ink",
                    )}
                  >
                    <item.icon
                      className={cn("size-[18px] shrink-0", active ? "text-mustard" : "text-muted group-hover:text-ink")}
                      aria-hidden
                    />
                    <span className="flex-1">{item.label}</span>
                    {item.badge && item.badge > 0 ? (
                      <span
                        className={cn(
                          "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold",
                          active ? "bg-mustard text-ink" : "bg-sindoor text-white",
                        )}
                      >
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>

          <p className="mt-7 px-3.5 text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
            {t.common.more}
          </p>
          <ul className="mt-2 space-y-1">
            {secondaryNav.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                      active ? "bg-ink text-shankha" : "text-ink/75 hover:bg-paper hover:text-ink",
                    )}
                  >
                    <item.icon
                      className={cn("size-[18px] shrink-0", active ? "text-mustard" : "text-muted group-hover:text-ink")}
                      aria-hidden
                    />
                    {item.label}
                  </Link>
                </li>
              );
            })}
            {isStaff ? (
              <li>
                <Link
                  href="/admin"
                  className="group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-ink/75 transition-colors hover:bg-paper hover:text-ink"
                >
                  <LayoutDashboard className="size-[18px] shrink-0 text-muted group-hover:text-ink" aria-hidden />
                  {t.nav.admin}
                </Link>
              </li>
            ) : null}
          </ul>
        </nav>

        <div className="shrink-0 border-t border-line p-3.5">
          {viewer ? (
            <Link
              href="/profile"
              className="flex items-center gap-3 rounded-2xl border border-line bg-paper/60 p-3 transition-colors hover:border-ink/40"
            >
              <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-mustard text-sm font-bold text-ink">
                {viewer.photoId ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/media/${viewer.photoId}`} alt="" className="size-full object-cover" />
                ) : (
                  Array.from(viewer.displayName.trim())[0] ?? "শু"
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold leading-tight text-ink">{viewer.displayName}</span>
                <span className="mt-0.5 block truncate text-[11px] text-muted">
                  {viewer.age ? `${viewer.age} · ` : ""}
                  {viewer.locality}
                </span>
              </span>
            </Link>
          ) : (
            <div className="rounded-2xl border border-line bg-paper/60 p-3 text-xs text-muted">
              <p className="font-semibold text-ink">{phone ? `+91 ${phone}` : "—"}</p>
              <Link href="/onboarding" className="mt-1 inline-block font-semibold text-ink underline decoration-mustard decoration-2 underline-offset-2">
                {t.landing.ctaPrimary}
              </Link>
            </div>
          )}
          <div className="mt-3 flex items-center justify-between px-1">
            <LanguageSwitcher />
            <form action={logoutAction}>
              <LogoutButton />
            </form>
          </div>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between gap-3 border-b border-line bg-shankha/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md lg:hidden">
        <Link href="/home" className="flex min-h-11 items-center gap-2" aria-label={t.brand.name}>
          <BrandMark className="size-8" />
          <span className="font-editorial text-[19px] font-bold leading-none text-ink">{t.brand.name}</span>
        </Link>
        <div className="flex items-center gap-1.5">
          <LanguageSwitcher />
          <Link
            href="/shortlist"
            aria-label={t.nav.shortlist}
            className={cn(
              "flex size-10 items-center justify-center rounded-full border transition-colors active:scale-95",
              isActive("/shortlist")
                ? "border-ink bg-mustard text-ink"
                : "border-line bg-paper text-ink hover:border-ink/40",
            )}
          >
            <Bookmark className="size-[18px]" aria-hidden />
          </Link>
          <Link
            href="/notifications"
            aria-label={t.nav.notifications}
            className={cn(
              "relative flex size-10 items-center justify-center rounded-full border transition-colors active:scale-95",
              isActive("/notifications")
                ? "border-ink bg-mustard text-ink"
                : "border-line bg-paper text-ink hover:border-ink/40",
            )}
          >
            <Bell className="size-[18px]" aria-hidden />
            {counts.notifications > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full border border-shankha bg-sindoor text-[9px] font-bold text-white">
                {counts.notifications > 9 ? "9+" : counts.notifications}
              </span>
            ) : null}
          </Link>
        </div>
      </header>

      <div className="lg:pl-68">
        <main className="mx-auto w-full max-w-6xl px-4 pb-24 pt-4 sm:px-6 sm:pt-6 lg:px-10 lg:pb-16 lg:pt-8">
          {children}
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-shankha/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
        aria-label={t.common.menu}
      >
        <div className="mx-auto flex max-w-lg items-stretch px-1.5">
          <BottomNavLink href="/home" label={t.nav.home} icon={Home} />
          <BottomNavLink href="/discover" label={t.nav.search} icon={Search} />
          <BottomNavLink href="/interests" label={t.nav.interests} icon={Inbox} badge={counts.interests} />
          <BottomNavLink href="/messages" label={t.nav.chats} icon={MessageCircle} badge={counts.chats} />
          <BottomNavLink href="/profile" label={t.nav.profile} icon={UserRound} />
        </div>
      </nav>
    </div>
  );
}

export function QuickIconLink({ href, label, icon: Icon }: { href: string; label: string; icon: React.ElementType }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2 rounded-full border border-line bg-shankha px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-ink"
    >
      <Icon className="size-3.5" aria-hidden />
      {label}
    </Link>
  );
}

export { Compass };
