import {
  Bell,
  CheckCheck,
  Inbox,
  LifeBuoy,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import { EmptyState, PageHeader } from "@/components/app/profile-bits";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Card } from "@/components/ui/card";
import {
  markAllNotificationsReadAction,
  openNotificationAction,
} from "@/app/actions/notifications";
import { requireUser } from "@/lib/data/access";
import { formatRelativeTime } from "@/lib/format";
import { getI18n } from "@/lib/i18n";
import type { NotificationType } from "@/lib/domain/constants";
import { cn } from "@/lib/utils";

const ICONS: Record<NotificationType, React.ElementType> = {
  interest_received: Inbox,
  interest_accepted: UserCheck,
  interest_declined: XCircle,
  new_message: MessageCircle,
  match: UserCheck,
  system: Bell,
  profile_approved: ShieldCheck,
  profile_rejected: ShieldAlert,
  report_update: ShieldAlert,
  support_update: LifeBuoy,
};

export default async function NotificationsPage() {
  const user = await requireUser();
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";

  const db = await getDb();
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(100);

  const unread = rows.filter((row) => !row.readAt).length;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        kicker={t.nav.notifications}
        title={t.notifications.title}
        subtitle={t.notifications.subtitle}
        actions={
          unread > 0 ? (
            <ActionForm
              action={markAllNotificationsReadAction}
              messages={{ all_read: t.notifications.allRead }}
            >
              <ActionSubmit variant="outline" size="sm">
                <CheckCheck aria-hidden />
                {t.notifications.markAllRead}
              </ActionSubmit>
            </ActionForm>
          ) : null
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={<Bell className="size-5" aria-hidden />}
          title={t.notifications.emptyTitle}
          body={t.notifications.emptyBody}
        />
      ) : (
        <div className="space-y-2.5">
          {rows.map((row) => {
            const Icon = ICONS[row.type] ?? Bell;
            const isUnread = !row.readAt;
            return (
              <Card
                key={row.id}
                className={cn(
                  "overflow-hidden transition-colors",
                  isUnread ? "border-ink/25 bg-shankha" : "bg-shankha/60",
                )}
              >
                <form action={openNotificationAction}>
                  <input type="hidden" name="notificationId" value={row.id} />
                  <button
                    type="submit"
                    className="flex w-full items-start gap-3.5 p-4 text-left transition-colors hover:bg-paper/60 sm:p-5"
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full border",
                        isUnread
                          ? "border-ink bg-mustard text-ink"
                          : "border-line bg-paper text-muted",
                      )}
                    >
                      <Icon className="size-4.5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-ink">
                          {isBn ? row.titleBn : row.titleEn}
                        </span>
                        {isUnread ? (
                          <span className="rounded-full bg-sindoor px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                            {t.notifications.unread}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-ink/75">
                        {isBn ? row.bodyBn : row.bodyEn}
                      </span>
                      <span className="mt-1.5 block text-[11px] text-muted">
                        {formatRelativeTime(row.createdAt, locale)}
                      </span>
                    </span>
                    <span className="mt-2 shrink-0 text-[11px] font-bold text-ink underline decoration-mustard decoration-2 underline-offset-2">
                      {t.notifications.view}
                    </span>
                  </button>
                </form>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
