import Link from "next/link";
import { BadgeCheck, Check, ShieldCheck, X } from "lucide-react";
import { count, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { profiles, verifications } from "@/db/schema";
import { PageHeader } from "@/components/app/profile-bits";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { reviewVerificationAction } from "@/app/actions/admin";
import { VERIFICATION_STATUSES, isOneOf, type VerificationStatus } from "@/lib/domain/constants";
import { formatDate } from "@/lib/format";
import { getI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const metadata = { title: "Verifications" };

export default async function AdminVerificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab: rawTab } = await searchParams;
  const tab: VerificationStatus | "all" =
    rawTab === "all"
      ? "all"
      : isOneOf(rawTab, VERIFICATION_STATUSES)
        ? rawTab
        : "pending";

  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const db = await getDb();

  const [rows, statusCounts] = await Promise.all([
    db
      .select({
        verification: verifications,
        profileId: profiles.id,
        displayName: profiles.displayName,
        profileStatus: profiles.status,
      })
      .from(verifications)
      .innerJoin(profiles, eq(profiles.id, verifications.profileId))
      .where(tab === "all" ? undefined : eq(verifications.status, tab))
      .orderBy(desc(verifications.createdAt))
      .limit(60),
    db.select({ status: verifications.status, value: count() }).from(verifications).groupBy(verifications.status),
  ]);

  const countFor = (s: VerificationStatus) => statusCounts.find((r) => r.status === s)?.value ?? 0;
  const totalCount = statusCounts.reduce((acc, r) => acc + r.value, 0);

  const tabs: { key: VerificationStatus | "all"; label: string; badge: number }[] = [
    { key: "pending", label: isBn ? "অপেক্ষমান" : "Pending", badge: countFor("pending") },
    { key: "approved", label: isBn ? "অনুমোদিত" : "Approved", badge: countFor("approved") },
    { key: "rejected", label: isBn ? "প্রত্যাখ্যাত" : "Rejected", badge: countFor("rejected") },
    { key: "all", label: t.common.all, badge: totalCount },
  ];

  const typeLabel = (type: string) => {
    const map: Record<string, { en: string; bn: string }> = {
      phone: { en: "Phone", bn: "মোবাইল" },
      photo: { en: "Photo / Selfie", bn: "ছবি / সেলফি" },
      identity: { en: "Identity", bn: "পরিচয়পত্র" },
      education: { en: "Education", bn: "শিক্ষাগত যোগ্যতা" },
      profession: { en: "Profession", bn: "পেশা" },
    };
    const item = map[type];
    return item ? (isBn ? item.bn : item.en) : type;
  };

  const statusTone = (status: VerificationStatus) =>
    status === "approved" ? "moss" : status === "rejected" ? "sindoor" : "mustard";

  const messages = {
    verification_updated: isBn ? "যাচাইয়ের অবস্থা হালনাগাদ হয়েছে।" : "Verification updated.",
    forbidden: isBn ? "আপনার এই কাজের অনুমতি নেই।" : "You do not have permission for that.",
    not_found: isBn ? "যাচাইয়ের অনুরোধ পাওয়া যায়নি।" : "Verification record not found.",
    invalid: t.common.error,
  };

  return (
    <div>
      <PageHeader
        kicker={t.admin.kicker}
        title={isBn ? "যাচাই পর্যালোচনা" : "Verification review"}
        subtitle={
          isBn
            ? "পরিচয়, ছবি, শিক্ষা ও পেশার যাচাই অনুরোধগুলো পর্যালোচনা করুন।"
            : "Review identity, photo, education, and profession verification records."
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {tabs.map((item) => {
          const active = tab === item.key;
          return (
            <Link
              key={item.key}
              href={item.key === "pending" ? "/admin/verifications" : `/admin/verifications?tab=${item.key}`}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors",
                active
                  ? "border-ink bg-ink text-shankha"
                  : "border-line bg-shankha text-ink/75 hover:border-ink/40 hover:text-ink",
              )}
            >
              {item.label}
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                  active ? "bg-mustard text-ink" : "bg-paper text-ink",
                )}
              >
                {item.badge}
              </span>
            </Link>
          );
        })}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line-strong bg-shankha px-6 py-14 text-center">
          <ShieldCheck className="mx-auto size-7 text-muted" aria-hidden />
          <p className="mt-2 text-sm font-semibold text-ink">
            {isBn ? "এই তালিকায় কোনো যাচাইয়ের অনুরোধ নেই।" : "No verification records in this queue."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map(({ verification, profileId, displayName, profileStatus }) => (
            <Card key={verification.id} className="p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <BadgeCheck className="size-4 text-ink" aria-hidden />
                    <Link
                      href={`/profiles/${profileId}`}
                      className="text-sm font-bold text-ink hover:underline hover:decoration-mustard hover:decoration-2"
                    >
                      {displayName}
                    </Link>
                    <Badge tone="ink" className="text-[10px]">
                      {typeLabel(verification.type)}
                    </Badge>
                    <Badge tone={statusTone(verification.status)} className="text-[10px]">
                      {verification.status}
                    </Badge>
                    <Badge className="text-[10px]">{t.enums.profileStatus[profileStatus]}</Badge>
                  </div>
                  <p className="text-xs text-muted">
                    {verification.method ? `${isBn ? "পদ্ধতি" : "Method"}: ${verification.method} · ` : ""}
                    {formatDate(verification.createdAt, locale)}
                  </p>
                  {verification.notes ? (
                    <p className="rounded-xl border border-line bg-paper/60 px-3 py-2 text-xs text-ink">
                      {verification.notes}
                    </p>
                  ) : null}
                </div>

                <ActionForm action={reviewVerificationAction} messages={messages} className="flex flex-col gap-2 sm:w-72 sm:shrink-0">
                  <input type="hidden" name="verificationId" value={verification.id} />
                  <Input
                    name="notes"
                    placeholder={isBn ? "পর্যালোচনা নোট (ঐচ্ছিক)" : "Review note (optional)"}
                    className="h-9 text-xs"
                  />
                  <div className="flex gap-2">
                    <ActionSubmit name="decision" value="approve" size="sm" variant="dark" className="flex-1">
                      <Check aria-hidden />
                      {isBn ? "অনুমোদন" : "Approve"}
                    </ActionSubmit>
                    <ActionSubmit name="decision" value="reject" size="sm" variant="danger" className="flex-1">
                      <X aria-hidden />
                      {isBn ? "প্রত্যাখ্যান" : "Reject"}
                    </ActionSubmit>
                  </div>
                </ActionForm>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
