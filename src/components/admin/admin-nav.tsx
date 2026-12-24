"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpenText,
  Flag,
  Image,
  LayoutDashboard,
  LifeBuoy,
  ListChecks,
  Map,
  UsersRound,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export type AdminCounts = {
  profiles: number;
  photos: number;
  reports: number;
  support: number;
};

export function AdminNav({ counts }: { counts: AdminCounts }) {
  const pathname = usePathname();
  const { t } = useI18n();

  const items: { href: string; label: string; icon: React.ElementType; badge?: number }[] = [
    { href: "/admin", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/admin/profiles", label: t.nav.profiles, icon: ListChecks, badge: counts.profiles },
    { href: "/admin/photos", label: t.nav.photos, icon: Image, badge: counts.photos },
    { href: "/admin/reports", label: t.nav.reports, icon: Flag, badge: counts.reports },
    { href: "/admin/locations", label: t.nav.locations, icon: Map },
    { href: "/admin/support", label: t.nav.support, icon: LifeBuoy, badge: counts.support },
    { href: "/admin/users", label: t.nav.users, icon: UsersRound },
    { href: "/admin/audit", label: t.nav.audit, icon: BookOpenText },
  ];

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav aria-label={t.nav.admin} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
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
  );
}
