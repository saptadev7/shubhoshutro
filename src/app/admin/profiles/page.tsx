import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  Check,
  ChevronDown,
  MapPin,
  RotateCcw,
  Search,
  ShieldAlert,
  UserRound,
  X,
} from "lucide-react";
import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { locations, profiles, users } from "@/db/schema";
import { PageHeader } from "@/components/app/profile-bits";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/form";
import { reviewProfileAction } from "@/app/actions/admin";
import { calculateAge, formatRelativeTime, maskPhone } from "@/lib/format";
import { getI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const metadata = { title: "Profile moderation" };

type Tab = "pending" | "all";

export default async function AdminProfilesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string }>;
}) {
  const { tab: rawTab, q: rawQ } = await searchParams;
  const tab: Tab = rawTab === "all" ? "all" : "pending";
  const q = (rawQ ?? "").trim().slice(0, 80);
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const db = await getDb();

  const filters: SQL[] = [];
  if (tab === "pending") filters.push(eq(profiles.status, "pending"));
  if (q) {
    const pattern = `%${q.replace(/[%_]/g, "")}%`;
    const search = or(
      ilike(profiles.displayName, pattern),
      ilike(profiles.fullName, pattern),
      ilike(users.phone, pattern),
    );
    if (search) filters.push(search);
  }

  const rows = await db
    .select({
      profile: profiles,
      phone: users.phone,
      localityName: locations.name,
      localityNameBn: locations.nameBn,
    })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .leftJoin(locations, eq(locations.id, profiles.currentLocalityId))
    .where(filters.length > 0 ? and(...filters) : undefined)
    .orderBy(tab === "pending" ? desc(profiles.updatedAt) : desc(profiles.updatedAt))
    .limit(60);

  const messages = {
    profile_approved: t.admin.approvedNotice,
    profile_rejected: t.admin.rejectedNotice,
    profile_suspended: t.admin.suspendedNotice,
    profile_restored: t.admin.restoredNotice,
    reason_required: t.admin.reasonRequired,
    invalid_state: isBn ? "এই অবস্থায় এটি করা যাবে না।" : "That action is not available in the profile's current state.",
    forbidden: isBn ? "আপনার এই কাজের অনুমতি নেই।" : "You do not have permission to do that.",
    invalid: t.common.error,
    not_found: isBn ? "প্রোফাইল পাওয়া যায়নি।" : "Profile not found.",
  };

  const statusTone = (status: string) =>
    status === "approved"
      ? "moss"
      : status === "pending" || status === "draft"
        ? "mustard"
        : status === "rejected" || status === "suspended"
          ? "sindoor"
          : "neutral";

  const tabHref = (next: Tab) => {
    const params = new URLSearchParams();
    params.set("tab", next);
    if (q) params.set("q", q);
    return `/admin/profiles?${params.toString()}`;
  };

  return (
    <div>
      <PageHeader kicker={t.admin.kicker} title={t.admin.profilesTitle} subtitle={t.admin.profilesSubtitle} />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5 rounded-2xl border border-line bg-shankha p-1.5">
          {(
            [
              { key: "pending" as const, label: t.admin.tabPending },
              { key: "all" as const, label: t.admin.tabAll },
            ]
          ).map((item) => {
            const active = tab === item.key;
            return (
              <Link
                key={item.key}
                href={tabHref(item.key)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-xl px-4 py-2 text-sm font-semibold transition-colors",
                  active ? "bg-ink text-shankha" : "text-ink/70 hover:bg-paper hover:text-ink",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        <form method="get" action="/admin/profiles" className="flex gap-2">
          <input type="hidden" name="tab" value={tab} />
          <label htmlFor="admin-profile-search" className="sr-only">
            {t.common.search}
          </label>
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input
              id="admin-profile-search"
              name="q"
              defaultValue={q}
              placeholder={isBn ? "নাম বা ফোন খুঁজুন" : "Search name or phone"}
              className="pl-10"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-full border border-ink bg-mustard px-5 text-sm font-semibold text-ink transition-colors hover:bg-[#ffd233]"
          >
            {t.common.search}
          </button>
        </form>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line-strong bg-shankha px-6 py-14 text-center">
          <p className="text-sm font-semibold text-ink">
            {tab === "pending" ? t.admin.noPendingProfiles : t.admin.noProfiles}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {rows.map(({ profile, phone, localityName, localityNameBn }) => {
            const age = calculateAge(profile.dateOfBirth);
            const locality =
              profile.livesInKolkata && (localityName || localityNameBn)
                ? isBn
                  ? localityNameBn || localityName
                  : localityName || localityNameBn
                : profile.livesInKolkata
                  ? profile.currentCity || (isBn ? "কলকাতা" : "Kolkata")
                  : profile.currentCity || (isBn ? "কলকাতার বাইরে" : "Outside Kolkata");

            return (
              <Card key={profile.id} className="overflow-hidden">
                <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink">
                        <UserRound className="size-4" aria-hidden />
                      </span>
                      <h2 className="text-base font-bold text-ink">
                        {profile.displayName}
                        <span className="ml-2 text-sm font-medium text-muted">
                          {profile.gender === "female" ? "♀" : "♂"} {age}
                        </span>
                      </h2>
                      <Badge tone={statusTone(profile.status)}>{t.enums.profileStatus[profile.status]}</Badge>
                      {profile.visibility !== "visible" ? (
                        <Badge tone="neutral">{t.enums.visibility[profile.visibility]}</Badge>
                      ) : null}
                    </div>

                    <dl className="mt-3 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wide text-muted">{t.admin.member}</dt>
                        <dd className="mt-0.5 text-ink">
                          {profile.fullName}
                          <span className="ml-1.5 font-mono text-[11px] text-muted">{maskPhone(phone)}</span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wide text-muted">{t.admin.location}</dt>
                        <dd className="mt-0.5 flex items-center gap-1 text-ink">
                          <MapPin className="size-3 shrink-0 text-muted" aria-hidden />
                          {locality}
                          {profile.willingToSettleInKolkata
                            ? ` · ${t.enums.timeline[profile.settlementTimeline]}`
                            : ""}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wide text-muted">
                          {t.admin.submitted} · {t.common.profileCompletion}
                        </dt>
                        <dd className="mt-0.5 text-ink">
                          {formatRelativeTime(profile.updatedAt, locale)} · {profile.completeness}%
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wide text-muted">
                          {t.fields.qualification} · {t.fields.occupation}
                        </dt>
                        <dd className="mt-0.5 text-ink">
                          {[
                            profile.qualification ? t.enums.education[profile.qualification] : null,
                            profile.occupation,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </dd>
                      </div>
                      <div className="sm:col-span-2 lg:col-span-2">
                        <dt className="text-[10px] font-bold uppercase tracking-wide text-muted">{t.fields.about}</dt>
                        <dd className="mt-0.5 line-clamp-2 leading-relaxed text-ink/80">{profile.about || "—"}</dd>
                      </div>
                    </dl>

                    {profile.status === "rejected" && profile.rejectionReason ? (
                      <p className="mt-3 rounded-xl border border-sindoor/20 bg-sindoor-soft px-3 py-2 text-xs leading-relaxed text-sindoor">
                        {profile.rejectionReason}
                      </p>
                    ) : null}
                    {profile.status === "suspended" && profile.rejectionReason ? (
                      <p className="mt-3 rounded-xl border border-sindoor/20 bg-sindoor-soft px-3 py-2 text-xs leading-relaxed text-sindoor">
                        {profile.rejectionReason}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-col gap-2 lg:w-72">
                    <Link
                      href={`/profiles/${profile.id}`}
                      className={buttonVariants({ variant: "outline", size: "sm", className: "w-full" })}
                    >
                      {t.common.viewProfile}
                      <ArrowUpRight aria-hidden />
                    </Link>

                    {profile.status === "pending" || profile.status === "rejected" ? (
                      <ActionForm action={reviewProfileAction} messages={messages}>
                        <input type="hidden" name="profileId" value={profile.id} />
                        <input type="hidden" name="decision" value="approve" />
                        <ActionSubmit size="sm" className="w-full">
                          <Check aria-hidden />
                          {t.admin.approve}
                        </ActionSubmit>
                      </ActionForm>
                    ) : null}

                    {profile.status === "pending" || profile.status === "rejected" || profile.status === "approved" ? (
                      <details className="group rounded-2xl border border-line bg-paper/40">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-semibold text-ink">
                          <span className="flex items-center gap-2">
                            {profile.status === "approved" ? (
                              <ShieldAlert className="size-3.5 text-sindoor" aria-hidden />
                            ) : (
                              <X className="size-3.5 text-sindoor" aria-hidden />
                            )}
                            {profile.status === "approved" ? t.admin.suspend : t.admin.reject}
                          </span>
                          <ChevronDown className="size-3.5 text-muted transition-transform group-open:rotate-180" aria-hidden />
                        </summary>
                        <div className="border-t border-line p-3">
                          <ActionForm action={reviewProfileAction} messages={messages} showInline className="space-y-2.5">
                            <input type="hidden" name="profileId" value={profile.id} />
                            <input
                              type="hidden"
                              name="decision"
                              value={profile.status === "approved" ? "suspend" : "reject"}
                            />
                            <label htmlFor={`reason-${profile.id}`} className="block text-[11px] font-semibold text-ink">
                              {profile.status === "approved" ? t.admin.rejectReason : t.admin.rejectReason}
                            </label>
                            <Textarea
                              id={`reason-${profile.id}`}
                              name="reason"
                              rows={3}
                              required
                              minLength={3}
                              maxLength={1000}
                              placeholder={
                                profile.status === "approved"
                                  ? isBn
                                    ? "স্থগিত করার কারণ লিখুন"
                                    : "Add a short reason for suspending"
                                  : t.admin.rejectReasonPlaceholder
                              }
                              className="bg-shankha text-xs"
                            />
                            <ActionSubmit
                              size="sm"
                              variant={profile.status === "approved" ? "danger" : "outline"}
                              className="w-full"
                            >
                              {profile.status === "approved" ? (
                                <>
                                  <ShieldAlert aria-hidden />
                                  {t.admin.suspend}
                                </>
                              ) : (
                                <>
                                  <X aria-hidden />
                                  {t.admin.reject}
                                </>
                              )}
                            </ActionSubmit>
                          </ActionForm>
                        </div>
                      </details>
                    ) : null}

                    {profile.status === "suspended" ? (
                      <ActionForm action={reviewProfileAction} messages={messages}>
                        <input type="hidden" name="profileId" value={profile.id} />
                        <input type="hidden" name="decision" value="restore" />
                        <ActionSubmit size="sm" className="w-full">
                          <RotateCcw aria-hidden />
                          {t.admin.restore}
                        </ActionSubmit>
                      </ActionForm>
                    ) : null}

                    {profile.status === "draft" ? (
                      <p className="rounded-xl border border-line bg-paper/50 px-3 py-2 text-[11px] leading-relaxed text-muted">
                        {isBn
                          ? "সদস্য এখনও প্রোফাইল জমা দেননি — কোনো পদক্ষেপের দরকার নেই।"
                          : "The member has not submitted this draft yet — no action needed."}
                      </p>
                    ) : null}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {rows.length >= 60 ? (
        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-muted">
          <BadgeCheck className="size-3.5" aria-hidden />
          {isBn ? "প্রথম ৬০টি ফলাফল দেখানো হচ্ছে। আরও দেখতে সার্চ ব্যবহার করুন।" : "Showing the first 60 results. Use search to narrow down."}
        </p>
      ) : null}
    </div>
  );
}
