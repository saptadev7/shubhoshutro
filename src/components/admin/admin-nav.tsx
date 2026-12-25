"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeCheck,
  BookOpenText,
  ChevronDown,
  Flag,
  Image,
  LayoutDashboard,
  LifeBuoy,
  ListChecks,
  Map,
  Menu,
  UsersRound,
  X,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export type AdminCounts = {
  profiles: number;
  photos: number;
  verifications: number;
  reports: number;
  support: number;
};

export function AdminNav({ counts }: { counts: AdminCounts }) {
  const pathname = usePathname();
  const { locale, t } = useI18n();
  const [mobileOpen, setMobileOpen] = useState(false);

  const items: { href: string; label: string; icon: React.ElementType; badge?: number }[] = [
    { href: "/admin", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/admin/profiles", label: t.nav.profiles, icon: ListChecks, badge: counts.profiles },
    { href: "/admin/photos", label: t.nav.photos, icon: Image, badge: counts.photos },
    {
      href: "/admin/verifications",
      label: locale === "bn" ? "যাচাই" : "Verifications",
      icon: BadgeCheck,
      badge: counts.verifications,
    },
    { href: "/admin/reports", label: t.nav.reports, icon: Flag, badge: counts.reports },
    { href: "/admin/locations", label: t.nav.locations, icon: Map },
    { href: "/admin/support", label: t.nav.support, icon: LifeBuoy, badge: counts.support },
    { href: "/admin/users", label: t.nav.users, icon: UsersRound },
    { href: "/admin/audit", label: t.nav.audit, icon: BookOpenText },
  ];

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);

  const activeItem = items.find((item) => isActive(item.href)) ?? items[0];
  const totalBadges = items.reduce((sum, item) => sum + (item.badge ?? 0), 0);

  return (
    <div className="space-y-2">
      {/* Mobile drawer toggle */}
      <div className="md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          className="flex w-full items-center justify-between rounded-2xl border border-line bg-shankha px-4 py-3 text-sm font-semibold text-ink"
        >
          <span className="flex items-center gap-2.5">
            {mobileOpen ? <X className="size-4 text-ink" aria-hidden /> : <Menu className="size-4 text-ink" aria-hidden />}
            <activeItem.icon className="size-4 text-sindoor" aria-hidden />
            <span>{activeItem.label}</span>
          </span>
          <span className="flex items-center gap-2">
            {totalBadges > 0 ? (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-sindoor px-1.5 text-[10px] font-bold text-white">
                {totalBadges > 99 ? "99+" : totalBadges}
              </span>
            ) : null}
            <ChevronDown className={cn("size-4 text-muted transition-transform", mobileOpen && "rotate-180")} aria-hidden />
          </span>
        </button>
        {mobileOpen ? (
          <nav
            aria-label={t.nav.admin}
            className="mt-2 grid grid-cols-1 gap-1.5 rounded-2xl border border-line bg-shankha p-2 shadow-sm"
          >
            {items.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
                    active ? "bg-ink text-shankha" : "text-ink/80 hover:bg-warm",
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <item.icon className={cn("size-4", active ? "text-mustard" : "text-muted")} aria-hidden />
                    {item.label}
                  </span>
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
              );
            })}
          </nav>
        ) : null}
      </div>

      {/* Desktop pill bar */}
      <nav aria-label={t.nav.admin} className="-mx-1 hidden gap-1.5 overflow-x-auto px-1 pb-1 md:flex">
        {items.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm",
                active
                  ? "border-ink bg-ink text-shankha"
                  : "border-line bg-shankha text-ink/75 hover:border-ink/40 hover:text-ink",
              )}
            >
              <item.icon className={cn("size-4", active ? "text-mustard" : "text-muted")} aria-hidden />
              {item.label}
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
          );
        })}
      </nav>
    </div>
  );
}
