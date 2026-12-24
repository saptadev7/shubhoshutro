import Link from "next/link";
import { Check, ChevronDown, Flag, MessageSquareQuote, ShieldAlert, UserRound } from "lucide-react";
import { desc, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { messages, profiles, reports, users } from "@/db/schema";
import { PageHeader } from "@/components/app/profile-bits";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { Checkbox, Select, Textarea } from "@/components/ui/form";
import { updateReportAction } from "@/app/actions/admin";
import { formatDate, formatRelativeTime } from "@/lib/format";
import { getI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const metadata = { title: "Safety reports" };

type Tab = "open" | "all";

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab: rawTab } = await searchParams;
  const tab: Tab = rawTab === "all" ? "all" : "open";
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const db = await getDb();

  const rows = await db
    .select()
    .from(reports)
    .where(tab === "open" ? inArray(reports.status, ["open", "reviewing"]) : undefined)
    .orderBy(desc(reports.createdAt))
    .limit(80);

  const reportedIds = Array.from(new Set(rows.map((row) => row.reportedProfileId).filter((id): id is string => Boolean(id))));
  const reporterIds = Array.from(new Set(rows.map((row) => row.reporterProfileId).filter((id): id is string => Boolean(id))));
  const userIds = Array.from(new Set(rows.map((row) => row.reporterUserId)));
  const messageIds = Array.from(new Set(rows.map((row) => row.reportedMessageId).filter((id): id is string => Boolean(id))));
  const profileIds = Array.from(new Set([...reportedIds, ...reporterIds]));

  const [profileRows, userRows, messageRows] = await Promise.all([
    profileIds.length > 0 ? db.select().from(profiles).where(inArray(profiles.id, profileIds)) : Promise.resolve([]),
    userIds.length > 0 ? db.select().from(users).where(inArray(users.id, userIds)) : Promise.resolve([]),
    messageIds.length > 0 ? db.select().from(messages).where(inArray(messages.id, messageIds)) : Promise.resolve([]),
  ]);

  const profileMap = new Map(profileRows.map((row) => [row.id, row]));
  const userMap = new Map(userRows.map((row) => [row.id, row]));
  const messageMap = new Map(messageRows.map((row) => [row.id, row]));

  const messagesMap = {
    report_updated: t.admin.reportUpdated,
    forbidden: isBn ? "আপনার এই কাজের অনুমতি নেই।" : "You do not have permission to do that.",
    invalid: t.common.error,
    not_found: isBn ? "রিপোর্ট পাওয়া যায়নি।" : "Report not found.",
  };

  const statusTone = (status: string) =>
    status === "open" ? "sindoor" : status === "reviewing" ? "mustard" : status === "resolved" ? "moss" : "neutral";

  return (
    <div>
      <PageHeader kicker={t.admin.kicker} title={t.admin.reportsTitle} subtitle={t.admin.reportsSubtitle} />

      <div className="mb-5 flex gap-1.5 rounded-2xl border border-line bg-shankha p-1.5 sm:w-fit">
        {(
          [
            { key: "open" as const, label: t.admin.tabOpen },
            { key: "all" as const, label: t.admin.tabAllReports },
          ]
        ).map((item) => {
          const active = tab === item.key;
          return (
            <Link
              key={item.key}
              href={`/admin/reports?tab=${item.key}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex-1 rounded-xl px-5 py-2 text-center text-sm font-semibold transition-colors sm:flex-none",
                active ? "bg-ink text-shankha" : "text-ink/70 hover:bg-paper hover:text-ink",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line-strong bg-shankha px-6 py-14 text-center">
          <p className="text-sm font-semibold text-ink">{t.admin.noReports}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {rows.map((report) => {
            const reported = report.reportedProfileId ? profileMap.get(report.reportedProfileId) : null;
            const reporterProfile = report.reporterProfileId ? profileMap.get(report.reporterProfileId) : null;
            const reporterUser = userMap.get(report.reporterUserId);
            const reportedMessage = report.reportedMessageId ? messageMap.get(report.reportedMessageId) : null;
            const isClosed = report.status === "resolved" || report.status === "dismissed";

            return (
              <Card key={report.id} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-paper/40 px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={statusTone(report.status)}>
                      <Flag className="size-3" aria-hidden />
                      {t.enums.reportStatus[report.status]}
                    </Badge>
                    <Badge>{t.enums.reportCategory[report.category]}</Badge>
                    <span className="font-mono text-[10px] text-muted">#{report.id.slice(0, 8)}</span>
                  </div>
                  <span className="text-[11px] text-muted">
                    {formatDate(report.createdAt, locale, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                    {" · "}
                    {formatRelativeTime(report.createdAt, locale)}
                  </span>
                </div>

                <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-line bg-paper/40 p-3.5">
                        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-sindoor">
                          <ShieldAlert className="size-3" aria-hidden />
                          {t.admin.reportedMember}
                        </p>
                        {reported ? (
                          <>
                            <Link
                              href={`/profiles/${reported.id}`}
                              className="mt-1 block text-sm font-bold text-ink hover:underline hover:decoration-mustard hover:decoration-2 hover:underline-offset-2"
                            >
                              {reported.displayName}
                            </Link>
                            <p className="mt-0.5 text-[11px] text-muted">
                              {t.enums.profileStatus[reported.status]} ·{" "}
                              {t.me.statusLabel}: {reported.completeness}%
                            </p>
                          </>
                        ) : (
                          <p className="mt-1 text-sm text-muted">{t.common.notProvided}</p>
                        )}
                      </div>
                      <div className="rounded-2xl border border-line bg-paper/40 p-3.5">
                        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-muted">
                          <UserRound className="size-3" aria-hidden />
                          {t.admin.reporter}
                        </p>
                        <p className="mt-1 text-sm font-bold text-ink">
                          {reporterProfile ? (
                            <Link
                              href={`/profiles/${reporterProfile.id}`}
                              className="hover:underline hover:decoration-mustard hover:decoration-2 hover:underline-offset-2"
                            >
                              {reporterProfile.displayName}
                            </Link>
                          ) : (
                            isBn
                              ? "প্রোফাইল ছাড়া অ্যাকাউন্ট"
                              : "Account without profile"
                          )}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-muted">
                          {reporterUser ? `+91 ${reporterUser.phone}` : "—"}
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{t.admin.details}</p>
                      {report.details ? (
                        <p className="mt-1 whitespace-pre-line rounded-2xl border border-line bg-shankha px-3.5 py-3 text-sm leading-relaxed text-ink/85">
                          {report.details}
                        </p>
                      ) : (
                        <p className="mt-1 text-sm italic text-muted">
                          {isBn ? "অতিরিক্ত বিবরণ দেওয়া হয়নি।" : "No additional details provided."}
                        </p>
                      )}
                    </div>

                    {reportedMessage ? (
                      <div className="rounded-2xl border border-mustard/60 bg-mustard-soft/40 p-3.5">
                        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-ink">
                          <MessageSquareQuote className="size-3" aria-hidden />
                          {isBn ? "সংযুক্ত বার্তা" : "Attached message"}
                        </p>
                        <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
                          {reportedMessage.body}
                        </p>
                        <p className="mt-1 text-[10px] text-muted">
                          {reportedMessage.kind === "contact"
                            ? isBn
                              ? "যোগাযোগের নম্বর"
                              : "Contact card"
                            : isBn
                              ? "টেক্সট বার্তা"
                              : "Text message"}{" "}
                          · {formatDate(reportedMessage.createdAt, locale)}
                        </p>
                      </div>
                    ) : null}
                  </div>

                  <div>
                    {isClosed ? (
                      <div className="rounded-2xl border border-line bg-paper/50 p-4">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{t.admin.resolutionNote}</p>
                        <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink/85">
                          {report.resolutionNote || (isBn ? "কোনো নোট নেই।" : "No note recorded.")}
                        </p>
                        <p className="mt-2 text-[11px] text-muted">
                          {report.resolvedAt
                            ? `${isBn ? "নিষ্পত্তি" : "Closed"}: ${formatDate(report.resolvedAt, locale)}`
                            : ""}
                        </p>
                      </div>
                    ) : (
                      <ActionForm action={updateReportAction} messages={messagesMap} showInline className="space-y-3">
                        <input type="hidden" name="reportId" value={report.id} />
                        <div>
                          <label htmlFor={`status-${report.id}`} className="mb-1.5 block text-xs font-semibold text-ink">
                            {t.common.status}
                          </label>
                          <Select id={`status-${report.id}`} name="status" defaultValue="resolved">
                            <option value="reviewing">{t.enums.reportStatus.reviewing}</option>
                            <option value="resolved">{t.enums.reportStatus.resolved}</option>
                            <option value="dismissed">{t.enums.reportStatus.dismissed}</option>
                          </Select>
                        </div>
                        <div>
                          <label htmlFor={`note-${report.id}`} className="mb-1.5 block text-xs font-semibold text-ink">
                            {t.admin.resolutionNote}
                          </label>
                          <Textarea
                            id={`note-${report.id}`}
                            name="resolutionNote"
                            rows={4}
                            maxLength={1000}
                            placeholder={
                              isBn
                                ? "কী দেখা গেল ও কী পদক্ষেপ নেওয়া হলো লিখুন। সদস্যকেও জানানো হবে।"
                                : "What did you find and what action did you take? This note is shared with the reporter."
                            }
                          />
                        </div>
                        {reported && reported.status !== "suspended" ? (
                          <Checkbox
                            name="suspendReported"
                            label={t.admin.suspendReported}
                            description={
                              isBn
                                ? "প্রোফাইল স্থগিত হলে সব সক্রিয় সংযোগ ও অপেক্ষমাণ আগ্রহ বাতিল হবে।"
                                : "Suspending ends active connections and withdraws pending interests for this member."
                            }
                          />
                        ) : null}
                        <details className="group">
                          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-xs font-semibold text-ink">
                            <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden />
                            {isBn ? "পদক্ষেপ নিশ্চিত করুন" : "Confirm decision"}
                          </summary>
                          <div className="mt-2.5">
                            <ActionSubmit size="sm" className="w-full">
                              <Check aria-hidden />
                              {t.admin.resolveAction}
                            </ActionSubmit>
                          </div>
                        </details>
                      </ActionForm>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
