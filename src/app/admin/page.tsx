import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  BadgeCheck,
  CircleCheck,
  Clock,
  Flag,
  HeartHandshake,
  Image,
  Inbox,
  LifeBuoy,
  ListChecks,
  MapPin,
  TrendingUp,
  UserCheck,
  UsersRound,
} from "lucide-react";
import { count, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  adminActions,
  connections,
  interests,
  locations,
  profilePhotos,
  profiles,
  reports,
  supportTickets,
  users,
} from "@/db/schema";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/app/profile-bits";
import { getI18n } from "@/lib/i18n";
import { formatRelativeTime, maskPhone } from "@/lib/format";
import { KOLKATA_ZONES, type KolkataZone } from "@/lib/domain/constants";

type AdminActionLabel = { en: string; bn: string };

const ACTION_LABELS: Record<string, AdminActionLabel> = {
  profile_approve: { en: "Approved profile", bn: "প্রোফাইল অনুমোদন" },
  profile_reject: { en: "Requested profile changes", bn: "প্রোফাইলে পরিবর্তন চাওয়া" },
  profile_suspend: { en: "Suspended profile", bn: "প্রোফাইল স্থগিত" },
  profile_restore: { en: "Restored profile", bn: "প্রোফাইল পুনর্বহাল" },
  photo_approve: { en: "Approved photo", bn: "ছবি অনুমোদন" },
  photo_reject: { en: "Rejected photo", bn: "ছবি প্রত্যাখ্যান" },
  report_open: { en: "Reopened report", bn: "রিপোর্ট পুনরায় খোলা" },
  report_reviewing: { en: "Started reviewing report", bn: "রিপোর্ট পর্যালোচনা শুরু" },
  report_resolved: { en: "Resolved report", bn: "রিপোর্ট নিষ্পত্তি" },
  report_dismissed: { en: "Dismissed report", bn: "রিপোর্ট খারিজ" },
  report_suspend_profile: { en: "Suspended profile after report", bn: "রিপোর্টের পর প্রোফাইল স্থগিত" },
  location_add: { en: "Added locality", bn: "এলাকা যোগ" },
  location_edit: { en: "Edited locality", bn: "এলাকা সম্পাদনা" },
  location_activate: { en: "Activated locality", bn: "এলাকা সক্রিয়" },
  location_deactivate: { en: "Paused locality", bn: "এলাকা নিষ্ক্রিয়" },
  ticket_open: { en: "Reopened support request", bn: "সহায়তা অনুরোধ পুনরায় খোলা" },
  ticket_in_progress: { en: "Support request in progress", bn: "সহায়তা অনুরোধ প্রক্রিয়াধীন" },
  ticket_resolved: { en: "Resolved support request", bn: "সহায়তা অনুরোধ নিষ্পন্ন" },
  ticket_closed: { en: "Closed support request", bn: "সহায়তা অনুরোধ বন্ধ" },
  user_role_change: { en: "Changed member role", bn: "সদস্যের ভূমিকা পরিবর্তন" },
  user_suspend: { en: "Suspended member account", bn: "সদস্যের অ্যাকাউন্ট স্থগিত" },
  user_ban: { en: "Banned member account", bn: "সদস্যের অ্যাকাউন্ট ব্যান" },
  user_restore: { en: "Restored member account", bn: "সদস্যের অ্যাকাউন্ট পুনর্বহাল" },
  verification_approve: { en: "Approved verification", bn: "যাচাই অনুমোদন" },
  verification_reject: { en: "Rejected verification", bn: "যাচাই প্রত্যাখ্যান" },
};

export default async function AdminDashboardPage() {
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const db = await getDb();

  const [userCount, profileStats, pendingPhotos, openReports, openTickets, activeConnections, interestStats, zoneRows, genderRows, recentActions] =
    await Promise.all([
      db.select({ value: count() }).from(users),
      db.select({ status: profiles.status, value: count() }).from(profiles).groupBy(profiles.status),
      db.select({ value: count() }).from(profilePhotos).where(eq(profilePhotos.status, "pending")),
      db
        .select({ value: count() })
        .from(reports)
        .where(sql`${reports.status} in ('open', 'reviewing')`),
      db
        .select({ value: count() })
        .from(supportTickets)
        .where(sql`${supportTickets.status} in ('open', 'in_progress')`),
      db.select({ value: count() }).from(connections).where(eq(connections.status, "active")),
      db.select({ status: interests.status, value: count() }).from(interests).groupBy(interests.status),
      db
        .select({ zone: locations.zone, value: count() })
        .from(profiles)
        .leftJoin(locations, eq(locations.id, profiles.currentLocalityId))
        .where(eq(profiles.status, "approved"))
        .groupBy(locations.zone),
      db
        .select({ gender: profiles.gender, value: count() })
        .from(profiles)
        .where(eq(profiles.status, "approved"))
        .groupBy(profiles.gender),
      db
        .select({
          id: adminActions.id,
          action: adminActions.action,
          targetType: adminActions.targetType,
          targetId: adminActions.targetId,
          notes: adminActions.notes,
          createdAt: adminActions.createdAt,
          adminPhone: users.phone,
        })
        .from(adminActions)
        .innerJoin(users, eq(users.id, adminActions.adminUserId))
        .orderBy(desc(adminActions.createdAt))
        .limit(8),
    ]);

  const byStatus = (status: string) => profileStats.find((row) => row.status === status)?.value ?? 0;
  const totalProfiles = profileStats.reduce((sum, row) => sum + row.value, 0);
  const accepted = interestStats.find((row) => row.status === "accepted")?.value ?? 0;
  const declined = interestStats.find((row) => row.status === "declined")?.value ?? 0;
  const responded = accepted + declined;
  const acceptanceRate = responded > 0 ? Math.round((accepted / responded) * 100) : null;

  const stats = [
    {
      label: t.admin.statMembers,
      value: userCount[0]?.value ?? 0,
      icon: UsersRound,
      href: "/admin/users",
      tone: "bg-ink text-mustard",
    },
    {
      label: t.admin.statApproved,
      value: byStatus("approved"),
      icon: BadgeCheck,
      href: "/admin/profiles?tab=all",
      tone: "bg-moss-soft text-moss",
    },
    {
      label: t.admin.statPendingProfiles,
      value: byStatus("pending"),
      icon: ListChecks,
      href: "/admin/profiles",
      tone: "bg-mustard-soft text-ink",
      highlight: byStatus("pending") > 0,
    },
    {
      label: t.admin.statPendingPhotos,
      value: pendingPhotos[0]?.value ?? 0,
      icon: Image,
      href: "/admin/photos",
      tone: "bg-mustard-soft text-ink",
      highlight: (pendingPhotos[0]?.value ?? 0) > 0,
    },
    {
      label: t.admin.statOpenReports,
      value: openReports[0]?.value ?? 0,
      icon: Flag,
      href: "/admin/reports",
      tone: "bg-sindoor-soft text-sindoor",
      highlight: (openReports[0]?.value ?? 0) > 0,
    },
    {
      label: t.admin.statOpenTickets,
      value: openTickets[0]?.value ?? 0,
      icon: LifeBuoy,
      href: "/admin/support",
      tone: "bg-sindoor-soft text-sindoor",
      highlight: (openTickets[0]?.value ?? 0) > 0,
    },
    {
      label: t.admin.statConnections,
      value: activeConnections[0]?.value ?? 0,
      icon: HeartHandshake,
      href: "/admin/users",
      tone: "bg-moss-soft text-moss",
    },
    {
      label: t.admin.statAcceptance,
      value: acceptanceRate === null ? "—" : `${acceptanceRate}%`,
      icon: TrendingUp,
      href: "/admin/users",
      tone: "bg-paper text-ink",
    },
  ];

  const zoneOrder: (KolkataZone | "unknown")[] = [...KOLKATA_ZONES, "unknown"];
  const zoneData = zoneOrder
    .map((zone) => ({
      zone,
      label:
        zone === "unknown"
          ? isBn
            ? "কলকাতার বাইরে / উল্লেখ নেই"
            : "Outside Kolkata / not set"
          : t.enums.zone[zone],
      value: zoneRows.find((row) => row.zone === zone)?.value ?? 0,
    }))
    .sort((a, b) => b.value - a.value);
  const maxZone = Math.max(1, ...zoneData.map((row) => row.value));
  const totalZone = zoneData.reduce((sum, row) => sum + row.value, 0);

  const femaleCount = genderRows.find((row) => row.gender === "female")?.value ?? 0;
  const maleCount = genderRows.find((row) => row.gender === "male")?.value ?? 0;
  const totalGender = Math.max(1, femaleCount + maleCount);

  const targetHref = (type: string, id: string) =>
    type === "profile" ? `/profiles/${id}` : null;

  return (
    <div>
      <PageHeader kicker={t.admin.kicker} title={t.admin.dashboardTitle} subtitle={t.admin.dashboardSubtitle} />

      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="group rounded-3xl border border-line bg-shankha p-4 shadow-[var(--shadow-card)] transition-colors hover:border-ink/50 sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${stat.tone}`}>
                <stat.icon className="size-4.5" aria-hidden />
              </span>
              <ArrowUpRight
                className="size-4 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink"
                aria-hidden
              />
            </div>
            <p className="mt-3 font-editorial text-3xl font-bold leading-none text-ink">
              {stat.value}
            </p>
            <p className="mt-1.5 text-xs font-medium leading-snug text-muted">{stat.label}</p>
            {stat.highlight ? (
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-sindoor px-2 py-0.5 text-[10px] font-bold text-white">
                <Clock className="size-2.5" aria-hidden />
                {isBn ? "পদক্ষেপ দরকার" : "Needs attention"}
              </span>
            ) : null}
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* Zone distribution */}
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-ink">
              <MapPin className="size-4.5 text-sindoor" aria-hidden />
              {t.admin.zoneDistribution}
            </h2>
            <span className="text-xs text-muted">
              {totalZone} / {totalProfiles}
            </span>
          </div>
          {totalZone === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-line-strong bg-paper/50 px-4 py-6 text-center text-sm text-muted">
              {isBn ? "এখনও অনুমোদিত প্রোফাইল নেই।" : "No approved profiles yet."}
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {zoneData.map((row) => (
                <li key={row.zone}>
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="font-semibold text-ink">{row.label}</span>
                    <span className="tabular-nums text-muted">
                      {row.value} · {Math.round((row.value / totalZone) * 100)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-paper">
                    <div
                      className={`h-full rounded-full ${row.zone === "unknown" ? "bg-muted/50" : "bg-ink"}`}
                      style={{ width: `${Math.max(row.value > 0 ? 4 : 0, Math.round((row.value / maxZone) * 100))}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-5">
          {/* Gender distribution */}
          <Card className="p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-ink">
              <UserCheck className="size-4.5 text-sindoor" aria-hidden />
              {t.admin.genderDistribution}
            </h2>
            <div className="mt-4 space-y-4">
              {[
                { label: t.enums.gender.female, value: femaleCount, bar: "bg-sindoor" },
                { label: t.enums.gender.male, value: maleCount, bar: "bg-ink" },
              ].map((row) => (
                <div key={row.label}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-semibold text-ink">{row.label}</span>
                    <span className="tabular-nums text-muted">
                      {row.value} · {Math.round((row.value / totalGender) * 100)}%
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-paper">
                    <div
                      className={`h-full rounded-full ${row.bar}`}
                      style={{ width: `${Math.round((row.value / totalGender) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            {femaleCount + maleCount === 0 ? (
              <p className="mt-3 text-xs text-muted">
                {isBn ? "অনুমোদিত প্রোফাইল শূন্য।" : "No approved profiles yet."}
              </p>
            ) : null}
          </Card>

          {/* Quick moderation shortcuts */}
          <Card className="p-5 sm:p-6">
            <h2 className="font-editorial text-xl font-bold text-ink">
              {isBn ? "পর্যালোচনার কাজ" : "Moderation shortcuts"}
            </h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {[
                { href: "/admin/profiles", label: t.admin.tabPending, value: byStatus("pending"), icon: ListChecks },
                { href: "/admin/photos", label: t.nav.photos, value: pendingPhotos[0]?.value ?? 0, icon: Image },
                { href: "/admin/reports", label: t.admin.tabOpen, value: openReports[0]?.value ?? 0, icon: Flag },
                { href: "/admin/support", label: t.nav.support, value: openTickets[0]?.value ?? 0, icon: Inbox },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper/50 px-3.5 py-3 text-sm font-semibold text-ink transition-colors hover:border-ink hover:bg-shankha"
                >
                  <span className="flex items-center gap-2">
                    <item.icon className="size-4 text-muted" aria-hidden />
                    {item.label}
                  </span>
                  <span
                    className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold ${
                      item.value > 0 ? "bg-sindoor text-white" : "bg-paper text-muted"
                    }`}
                  >
                    {item.value}
                  </span>
                </Link>
              ))}
            </div>
            <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
              <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-moss" aria-hidden />
              {t.admin.verifyNote}
            </p>
          </Card>
        </div>
      </div>

      {/* Recent activity */}
      <Card className="mt-5 overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-ink">
            <Activity className="size-4.5 text-sindoor" aria-hidden />
            {t.admin.recentActivity}
          </h2>
          <Link
            href="/admin/audit"
            className="text-xs font-bold text-ink underline decoration-mustard decoration-2 underline-offset-4 hover:decoration-ink"
          >
            {t.common.viewAll}
          </Link>
        </div>
        {recentActions.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted sm:px-6">{t.admin.noActivity}</p>
        ) : (
          <ul className="divide-y divide-line">
            {recentActions.map((action) => {
              const label = ACTION_LABELS[action.action];
              const href = targetHref(action.targetType, action.targetId);
              return (
                <li key={action.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-5 py-3.5 sm:px-6">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {label ? (isBn ? label.bn : label.en) : action.action}
                      <span className="ml-2 font-mono text-[11px] font-normal text-muted">
                        {action.targetType}
                      </span>
                    </p>
                    {action.notes ? (
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted">{action.notes}</p>
                    ) : null}
                    <p className="mt-0.5 text-[11px] text-muted">
                      {maskPhone(action.adminPhone)}
                      {href ? (
                        <>
                          {" · "}
                          <Link
                            href={href}
                            className="font-semibold text-ink underline decoration-mustard decoration-2 underline-offset-2"
                          >
                            {isBn ? "প্রোফাইল দেখুন" : "View profile"}
                          </Link>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted">
                    {formatRelativeTime(action.createdAt, locale)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
