import Link from "next/link";
import { Search, ShieldCheck, UserRound } from "lucide-react";
import { and, count, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { profiles, users } from "@/db/schema";
import { PageHeader } from "@/components/app/profile-bits";
import { ActionForm } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { Input, Select } from "@/components/ui/form";
import { updateUserRoleAction, updateUserStatusAction } from "@/app/actions/admin";
import { getSessionUser } from "@/lib/auth";
import { USER_ROLES } from "@/lib/domain/constants";
import { formatDate, maskPhone } from "@/lib/format";
import { getI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const metadata = { title: "Members" };

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string }>;
}) {
  const { q: rawQ, role: rawRole } = await searchParams;
  const q = (rawQ ?? "").trim().slice(0, 80);
  const roleFilter = rawRole && (USER_ROLES as readonly string[]).includes(rawRole) ? rawRole : "";
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const staff = await getSessionUser();
  const isAdmin = staff?.role === "admin";
  const db = await getDb();

  const filters: SQL[] = [];
  if (q) {
    const pattern = `%${q.replace(/[%_]/g, "")}%`;
    const search = or(
      ilike(users.phone, pattern),
      ilike(profiles.displayName, pattern),
      ilike(profiles.fullName, pattern),
    );
    if (search) filters.push(search);
  }
  if (roleFilter) filters.push(eq(users.role, roleFilter as (typeof USER_ROLES)[number]));

  const [rows, roleCounts] = await Promise.all([
    db
      .select({
        user: users,
        profileId: profiles.id,
        displayName: profiles.displayName,
        profileStatus: profiles.status,
      })
      .from(users)
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .where(filters.length > 0 ? and(...filters) : undefined)
      .orderBy(desc(users.createdAt))
      .limit(80),
    db.select({ role: users.role, value: count() }).from(users).groupBy(users.role),
  ]);

  const total = roleCounts.reduce((sum, row) => sum + row.value, 0);
  const countFor = (role: string) => roleCounts.find((row) => row.role === role)?.value ?? 0;

  const messages = {
    role_updated: t.admin.roleUpdated,
    status_updated: isBn ? "অ্যাকাউন্টের অবস্থা হালনাগাদ হয়েছে।" : "Account status updated.",
    cannot_change_self: isBn ? "নিজের অ্যাকাউন্ট বদলানো যাবে না।" : "You cannot change your own account.",
    last_admin: isBn
      ? "অন্তত একজন অ্যাডমিন সক্রিয় থাকতে হবে।"
      : "At least one active admin must remain.",
    forbidden: isBn ? "এই কাজের অনুমতি নেই।" : "You do not have permission for that action.",
    invalid: t.common.error,
    not_found: isBn ? "সদস্যকে পাওয়া যায়নি।" : "Member not found.",
  };

  const roleTone = (role: string) => (role === "admin" ? "sindoor" : role === "moderator" ? "mustard" : "neutral");

  const hrefFor = (nextRole: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (nextRole) params.set("role", nextRole);
    const qs = params.toString();
    return qs ? `/admin/users?${qs}` : "/admin/users";
  };

  return (
    <div>
      <PageHeader kicker={t.admin.kicker} title={t.admin.usersTitle} subtitle={t.admin.usersSubtitle} />

      {/* Summary + filters */}
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href={hrefFor("")}
          className={cn(
            "rounded-2xl border p-4 transition-colors",
            roleFilter === "" ? "border-ink bg-shankha" : "border-line bg-shankha hover:border-ink/50",
          )}
        >
          <p className="font-editorial text-2xl font-bold leading-none text-ink">{total}</p>
          <p className="mt-1 text-xs font-medium text-muted">{isBn ? "সব অ্যাকাউন্ট" : "All accounts"}</p>
        </Link>
        {USER_ROLES.map((role) => (
          <Link
            key={role}
            href={hrefFor(role)}
            className={cn(
              "rounded-2xl border p-4 transition-colors",
              roleFilter === role ? "border-ink bg-shankha" : "border-line bg-shankha hover:border-ink/50",
            )}
          >
            <p className="font-editorial text-2xl font-bold leading-none text-ink">{countFor(role)}</p>
            <p className="mt-1 text-xs font-medium text-muted">{t.enums.role[role]}</p>
          </Link>
        ))}
      </div>

      <form method="get" action="/admin/users" className="mb-5 flex flex-col gap-2 sm:flex-row">
        {roleFilter ? <input type="hidden" name="role" value={roleFilter} /> : null}
        <label htmlFor="admin-user-search" className="sr-only">
          {t.common.search}
        </label>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            id="admin-user-search"
            name="q"
            defaultValue={q}
            placeholder={isBn ? "নাম বা মোবাইল নম্বর খুঁজুন" : "Search name or mobile number"}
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

      {rows.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line-strong bg-shankha px-6 py-14 text-center">
          <p className="text-sm font-semibold text-ink">{t.admin.usersEmpty}</p>
        </div>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-line">
            {rows.map(({ user, profileId, displayName, profileStatus }) => {
              const isSelf = user.id === staff?.id;
              return (
                <li
                  key={user.id}
                  className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:px-5"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink">
                      {user.role === "member" ? (
                        <UserRound className="size-4.5" aria-hidden />
                      ) : (
                        <ShieldCheck className="size-4.5" aria-hidden />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink">
                        {profileId && displayName ? (
                          <Link
                            href={`/profiles/${profileId}`}
                            className="hover:underline hover:decoration-mustard hover:decoration-2 hover:underline-offset-2"
                          >
                            {displayName}
                          </Link>
                        ) : (
                          <span className="text-muted">{t.admin.noProfile}</span>
                        )}
                        <Badge tone={roleTone(user.role)} className="text-[10px]">
                          {t.enums.role[user.role]}
                        </Badge>
                        {user.status !== "active" ? (
                          <Badge tone="sindoor" className="text-[10px]">
                            {t.enums.userStatus[user.status]}
                          </Badge>
                        ) : null}
                        {profileStatus && profileStatus !== "approved" ? (
                          <Badge className="text-[10px]">{t.enums.profileStatus[profileStatus]}</Badge>
                        ) : null}
                        {isSelf ? (
                          <Badge tone="ink" className="text-[10px]">
                            {isBn ? "আপনি" : "You"}
                          </Badge>
                        ) : null}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted">
                        <span className="font-mono text-xs text-ink">{maskPhone(user.phone)}</span>
                        <span>
                          {t.admin.memberSince} {formatDate(user.createdAt, locale)}
                        </span>
                        <span>{user.locale === "bn" ? "বাংলা" : "English"}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isAdmin ? (
                      <ActionForm action={updateUserRoleAction} messages={messages} className="shrink-0">
                        <input type="hidden" name="userId" value={user.id} />
                        <div className="flex items-center gap-2">
                          <label htmlFor={`role-${user.id}`} className="sr-only">
                            {t.admin.role}
                          </label>
                          <Select
                            id={`role-${user.id}`}
                            name="role"
                            defaultValue={user.role}
                            disabled={isSelf}
                            className="h-9 w-36 text-xs"
                          >
                            {USER_ROLES.map((role) => (
                              <option key={role} value={role}>
                                {t.enums.role[role]}
                              </option>
                            ))}
                          </Select>
                          <ConfirmSubmit
                            size="sm"
                            variant="outline"
                            disabled={isSelf}
                            message={isBn
                              ? "এই সদস্যের ভূমিকা বদলাবেন? মডারেটর ও অ্যাডমিন অ্যাডমিন প্যানেলে ঢুকতে পারবেন।"
                              : "Change this member's role? Moderators and admins can access the admin panel."}
                          >
                            {isBn ? "বদলান" : "Update"}
                          </ConfirmSubmit>
                        </div>
                      </ActionForm>
                    ) : null}

                    {!isSelf && user.status !== "deleted" && (user.role === "member" || isAdmin) ? (
                      <ActionForm action={updateUserStatusAction} messages={messages} className="flex items-center gap-1.5">
                        <input type="hidden" name="userId" value={user.id} />
                        {user.status === "active" ? (
                          <>
                            <ConfirmSubmit
                              name="decision"
                              value="suspend"
                              size="sm"
                              variant="outline"
                              message={isBn ? "এই অ্যাকাউন্টটি সাময়িকভাবে স্থগিত করবেন?" : "Suspend this account?"}
                            >
                              {isBn ? "স্থগিত" : "Suspend"}
                            </ConfirmSubmit>
                            <ConfirmSubmit
                              name="decision"
                              value="ban"
                              size="sm"
                              variant="danger"
                              message={isBn ? "এই অ্যাকাউন্টটি স্থায়ীভাবে নিষিদ্ধ (ব্যান) করবেন?" : "Permanently ban this account?"}
                            >
                              {isBn ? "ব্যান" : "Ban"}
                            </ConfirmSubmit>
                          </>
                        ) : (
                          <ConfirmSubmit
                            name="decision"
                            value="restore"
                            size="sm"
                            variant="dark"
                            message={isBn ? "এই অ্যাকাউন্টটি আবার সক্রিয় করবেন?" : "Restore this account to active?"}
                          >
                            {isBn ? "পুনর্বহাল" : "Restore"}
                          </ConfirmSubmit>
                        )}
                      </ActionForm>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {rows.length >= 80 ? (
        <p className="mt-4 text-center text-xs text-muted">
          {isBn ? "প্রথম ৮০টি অ্যাকাউন্ট দেখানো হচ্ছে। সার্চ দিয়ে আরও নির্দিষ্ট করুন।" : "Showing the first 80 accounts. Search to narrow down."}
        </p>
      ) : null}
    </div>
  );
}
