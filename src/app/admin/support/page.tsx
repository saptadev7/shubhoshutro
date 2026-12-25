import Link from "next/link";
import { Check, Clock, LifeBuoy, Mail, Phone, UserRound } from "lucide-react";
import { desc, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { supportTickets, users } from "@/db/schema";
import { PageHeader } from "@/components/app/profile-bits";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/form";
import { updateTicketAction } from "@/app/actions/admin";
import { TICKET_STATUSES } from "@/lib/domain/constants";
import { formatDate, formatRelativeTime, maskContact, maskPhone } from "@/lib/format";
import { getI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const metadata = { title: "Support requests" };

export default async function AdminSupportPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status: rawStatus } = await searchParams;
  const activeFilter = rawStatus === "closed" || rawStatus === "all" ? rawStatus : "open";
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const db = await getDb();

  const where =
    activeFilter === "open"
      ? inArray(supportTickets.status, ["open", "in_progress"])
      : activeFilter === "closed"
        ? inArray(supportTickets.status, ["resolved", "closed"])
        : undefined;

  const rows = await db
    .select()
    .from(supportTickets)
    .where(where)
    .orderBy(desc(supportTickets.createdAt))
    .limit(80);

  const userIds = Array.from(new Set(rows.map((row) => row.userId).filter((id): id is string => Boolean(id))));
  const userRows = userIds.length > 0 ? await db.select().from(users).where(inArray(users.id, userIds)) : [];
  const userMap = new Map(userRows.map((row) => [row.id, row]));

  const messages = {
    ticket_updated: t.admin.ticketUpdated,
    forbidden: isBn ? "আপনার এই কাজের অনুমতি নেই।" : "You do not have permission to do that.",
    invalid: t.common.error,
    not_found: isBn ? "অনুরোধটি পাওয়া যায়নি।" : "Request not found.",
  };

  const statusTone = (status: string) =>
    status === "open" ? "mustard" : status === "in_progress" ? "neutral" : status === "resolved" ? "moss" : "neutral";

  const filters = [
    { key: "open" as const, label: isBn ? "খোলা" : "Open" },
    { key: "closed" as const, label: isBn ? "নিষ্পন্ন" : "Closed" },
    { key: "all" as const, label: t.admin.tabAll },
  ];

  return (
    <div>
      <PageHeader kicker={t.admin.kicker} title={t.admin.supportTitle} subtitle={t.admin.supportSubtitle} />

      <div className="mb-5 flex gap-1.5 rounded-2xl border border-line bg-shankha p-1.5 sm:w-fit">
        {filters.map((item) => {
          const active = activeFilter === item.key;
          return (
            <Link
              key={item.key}
              href={`/admin/support?status=${item.key}`}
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
          <p className="flex items-center justify-center gap-2 text-sm font-semibold text-ink">
            <LifeBuoy className="size-4 text-muted" aria-hidden />
            {t.admin.noTickets}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {rows.map((ticket) => {
            const user = ticket.userId ? userMap.get(ticket.userId) : null;
            const isClosed = ticket.status === "resolved" || ticket.status === "closed";

            return (
              <Card key={ticket.id} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-paper/40 px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={statusTone(ticket.status)}>
                      {ticket.status === "open" ? (
                        <Clock className="size-3" aria-hidden />
                      ) : ticket.status === "resolved" || ticket.status === "closed" ? (
                        <Check className="size-3" aria-hidden />
                      ) : null}
                      {t.enums.ticketStatus[ticket.status]}
                    </Badge>
                    <Badge>{t.enums.ticketCategory[ticket.category]}</Badge>
                    <span className="font-mono text-[10px] text-muted">#{ticket.id.slice(0, 8)}</span>
                  </div>
                  <span className="text-[11px] text-muted">
                    {formatRelativeTime(ticket.createdAt, locale)}
                  </span>
                </div>

                <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-ink">{ticket.subject}</h2>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <UserRound className="size-3.5" aria-hidden />
                        {user ? (
                          <span className="font-mono text-ink">{maskPhone(user.phone)}</span>
                        ) : (
                          <span>{t.common.notProvided}</span>
                        )}
                      </span>
                      {ticket.contact ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="size-3.5" aria-hidden />
                          <span className="font-mono text-ink">{maskContact(ticket.contact)}</span>
                        </span>
                      ) : null}
                      {user?.status === "suspended" ? <Badge tone="sindoor">{t.enums.userStatus.suspended}</Badge> : null}
                    </div>
                    <p className="mt-3 whitespace-pre-line rounded-2xl border border-line bg-shankha px-3.5 py-3 text-sm leading-relaxed text-ink/85">
                      {ticket.message}
                    </p>
                    <p className="mt-2 text-[11px] text-muted">
                      {formatDate(ticket.createdAt, locale, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                      {user ? (
                        <>
                          {" · "}
                          <Link
                            href="/admin/users"
                            className="font-semibold text-ink underline decoration-mustard decoration-2 underline-offset-2"
                          >
                            {isBn ? "সদস্য তালিকায় দেখুন" : "Find in members"}
                          </Link>
                        </>
                      ) : null}
                    </p>
                  </div>

                  <div>
                    <ActionForm action={updateTicketAction} messages={messages} showInline className="space-y-3">
                      <input type="hidden" name="ticketId" value={ticket.id} />
                      <div>
                        <label htmlFor={`ticket-status-${ticket.id}`} className="mb-1.5 block text-xs font-semibold text-ink">
                          {t.common.status}
                        </label>
                        <Select
                          id={`ticket-status-${ticket.id}`}
                          name="status"
                          defaultValue={ticket.status === "open" ? "in_progress" : ticket.status}
                        >
                          {TICKET_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {t.enums.ticketStatus[status]}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div>
                        <label htmlFor={`ticket-note-${ticket.id}`} className="mb-1.5 block text-xs font-semibold text-ink">
                          {t.admin.resolution}
                        </label>
                        <Textarea
                          id={`ticket-note-${ticket.id}`}
                          name="resolutionNote"
                          rows={4}
                          maxLength={1500}
                          defaultValue={ticket.resolutionNote ?? ""}
                          placeholder={
                            isBn
                              ? "সদস্যকে জানানো হবে এমন উত্তর বা নোট লিখুন।"
                              : "Write a reply or internal note. This is shared with the member."
                          }
                        />
                      </div>
                      {isClosed ? (
                        <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
                          <Mail className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                          {isBn
                            ? "নোট আপডেট করলে সদস্যকেও জানানো হবে। আবার খোলা দরকার হলে অবস্থা “খোলা” করুন।"
                            : "Updating the note notifies the member again. Set the status back to Open if it needs another look."}
                        </p>
                      ) : null}
                      <ActionSubmit size="sm" variant={isClosed ? "outline" : "primary"} className="w-full">
                        <Check aria-hidden />
                        {t.admin.updateTicket}
                      </ActionSubmit>
                    </ActionForm>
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
