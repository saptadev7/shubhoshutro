import Link from "next/link";
import { BookOpenText, ChevronLeft, ChevronRight } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { adminActions, users } from "@/db/schema";
import { PageHeader } from "@/components/app/profile-bits";
import { Badge, Card } from "@/components/ui/card";
import { formatDate, formatRelativeTime, maskPhone } from "@/lib/format";
import { getI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const metadata = { title: "Moderation audit log" };

const PAGE_SIZE = 50;

type ActionLabel = { en: string; bn: string };

const ACTION_LABELS: Record<string, ActionLabel> = {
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
  location_activate: { en: "Activated locality", bn: "এলাকা সক্রিয়" },
  location_deactivate: { en: "Paused locality", bn: "এলাকা নিষ্ক্রিয়" },
  ticket_open: { en: "Reopened support request", bn: "সহায়তা অনুরোধ পুনরায় খোলা" },
  ticket_in_progress: { en: "Support request in progress", bn: "সহায়তা অনুরোধ প্রক্রিয়াধীন" },
  ticket_resolved: { en: "Resolved support request", bn: "সহায়তা অনুরোধ নিষ্পন্ন" },
  ticket_closed: { en: "Closed support request", bn: "সহায়তা অনুরোধ বন্ধ" },
  user_role_change: { en: "Changed member role", bn: "সদস্যের ভূমিকা পরিবর্তন" },
};

const TARGET_LABELS: Record<string, { en: string; bn: string }> = {
  profile: { en: "Profile", bn: "প্রোফাইল" },
  profile_photo: { en: "Photo", bn: "ছবি" },
  report: { en: "Report", bn: "রিপোর্ট" },
  location: { en: "Locality", bn: "এলাকা" },
  support_ticket: { en: "Support request", bn: "সহায়তা অনুরোধ" },
  user: { en: "Member", bn: "সদস্য" },
};

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: rawPage } = await searchParams;
  const parsed = Number.parseInt(rawPage ?? "1", 10);
  const page = Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 500) : 1;
  const offset = (page - 1) * PAGE_SIZE;
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const db = await getDb();

  const rows = await db
    .select({
      id: adminActions.id,
      action: adminActions.action,
      targetType: adminActions.targetType,
      targetId: adminActions.targetId,
      notes: adminActions.notes,
      createdAt: adminActions.createdAt,
      adminPhone: users.phone,
      adminRole: users.role,
    })
    .from(adminActions)
    .innerJoin(users, eq(users.id, adminActions.adminUserId))
    .orderBy(desc(adminActions.createdAt))
    .limit(PAGE_SIZE + 1)
    .offset(offset);

  const hasMore = rows.length > PAGE_SIZE;
  const items = hasMore ? rows.slice(0, PAGE_SIZE) : rows;

  const targetHref = (type: string, id: string) => {
    if (type === "profile") return `/profiles/${id}`;
    return null;
  };

  return (
    <div>
      <PageHeader kicker={t.admin.kicker} title={t.admin.auditTitle} subtitle={t.admin.auditSubtitle} />

      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line-strong bg-shankha px-6 py-14 text-center">
          <p className="flex items-center justify-center gap-2 text-sm font-semibold text-ink">
            <BookOpenText className="size-4 text-muted" aria-hidden />
            {t.admin.noAudit}
          </p>
        </div>
      ) : (
        <>
          <Card className="overflow-hidden">
            <div className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)_minmax(0,1.2fr)_minmax(0,1fr)] gap-4 border-b border-line bg-paper/60 px-5 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted lg:grid">
              <span>{t.admin.auditAction}</span>
              <span>{t.admin.auditTarget}</span>
              <span>{t.admin.auditNotes}</span>
              <span className="text-right">{t.admin.auditAdmin}</span>
            </div>
            <ul className="divide-y divide-line">
              {items.map((row) => {
                const actionLabel = ACTION_LABELS[row.action];
                const targetLabel = TARGET_LABELS[row.targetType];
                const href = targetHref(row.targetType, row.targetId);
                const isDestructive =
                  row.action.includes("suspend") || row.action.includes("reject") || row.action.includes("deactivate");
                return (
                  <li
                    key={row.id}
                    className="grid gap-2 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)_minmax(0,1.2fr)_minmax(0,1fr)] lg:items-start lg:gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">
                        {actionLabel ? (isBn ? actionLabel.bn : actionLabel.en) : row.action}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-muted">{row.action}</p>
                    </div>
                    <div className="min-w-0 text-xs">
                      <Badge tone={isDestructive ? "sindoor" : "neutral"} className="text-[10px]">
                        {targetLabel ? (isBn ? targetLabel.bn : targetLabel.en) : row.targetType}
                      </Badge>
                      <p className="mt-1 truncate font-mono text-[10px] text-muted" title={row.targetId}>
                        {href ? (
                          <Link href={href} className="underline decoration-mustard decoration-2 underline-offset-2 hover:text-ink">
                            {row.targetId.slice(0, 10)}…
                          </Link>
                        ) : (
                          row.targetId.slice(0, 14)
                        )}
                      </p>
                    </div>
                    <div className="min-w-0">
                      {row.notes ? (
                        <p className="whitespace-pre-line break-words text-xs leading-relaxed text-ink/80">{row.notes}</p>
                      ) : (
                        <span className="text-xs text-muted">—</span>
                      )}
                    </div>
                    <div className="text-xs text-muted lg:text-right">
                      <p className="font-mono text-ink">{maskPhone(row.adminPhone)}</p>
                      <p className="mt-0.5 text-[11px]">{t.enums.role[row.adminRole]}</p>
                      <p className="mt-1 text-[11px]" title={formatDate(row.createdAt, locale, { dateStyle: "medium", timeStyle: "short" })}>
                        {formatRelativeTime(row.createdAt, locale)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>

          <div className="mt-5 flex items-center justify-between gap-3">
            <p className="text-xs text-muted">
              {isBn ? `পৃষ্ঠা ${page}` : `Page ${page}`}
              {items.length > 0 ? ` · ${offset + 1}–${offset + items.length}` : ""}
            </p>
            <div className="flex gap-2">
              <Link
                href={`/admin/audit?page=${page - 1}`}
                aria-disabled={page <= 1}
                tabIndex={page <= 1 ? -1 : undefined}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-shankha px-4 text-sm font-semibold text-ink transition-colors hover:border-ink",
                  page <= 1 && "pointer-events-none opacity-40",
                )}
              >
                <ChevronLeft className="size-4" aria-hidden />
                {isBn ? "আগের" : "Previous"}
              </Link>
              <Link
                href={`/admin/audit?page=${page + 1}`}
                aria-disabled={!hasMore}
                tabIndex={!hasMore ? -1 : undefined}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-shankha px-4 text-sm font-semibold text-ink transition-colors hover:border-ink",
                  !hasMore && "pointer-events-none opacity-40",
                )}
              >
                {isBn ? "পরের" : "Next"}
                <ChevronRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
