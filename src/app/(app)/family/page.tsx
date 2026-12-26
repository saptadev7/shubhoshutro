import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  KeyRound,
  Pencil,
  ShieldCheck,
  UserRound,
  UserX,
  UsersRound,
} from "lucide-react";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { familyActivityLogs, profileManagers, profiles, users } from "@/db/schema";
import { FamilyInviteCard } from "@/components/app/family-invite-card";
import { EmptyState, PageHeader } from "@/components/app/profile-bits";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { Badge, Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { Field, Input } from "@/components/ui/form";
import {
  redeemManagerInviteAction,
  revokeManagerAction,
} from "@/app/actions/family";
import { getManagedProfiles, getViewer } from "@/lib/data/access";
import { formatDate, maskPhone } from "@/lib/format";
import { getI18n } from "@/lib/i18n";

export const metadata = { title: "Family access" };

export default async function FamilyPage() {
  const viewer = await getViewer();
  const user = viewer?.user ?? null;
  if (!user) redirect("/login");
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const db = await getDb();

  const [managerRows, managed, activityRows] = await Promise.all([
    viewer
      ? db
          .select({
            id: profileManagers.id,
            permissions: profileManagers.permissions,
            createdAt: profileManagers.createdAt,
            phone: users.phone,
            managerName: profiles.displayName,
            managerStatus: users.status,
          })
          .from(profileManagers)
          .innerJoin(users, eq(users.id, profileManagers.managerUserId))
          .leftJoin(profiles, eq(profiles.userId, profileManagers.managerUserId))
          .where(and(eq(profileManagers.profileId, viewer.profile.id), eq(profileManagers.status, "active")))
          .orderBy(desc(profileManagers.createdAt))
      : Promise.resolve([]),
    getManagedProfiles(user.id),
    viewer
      ? db
          .select({
            id: familyActivityLogs.id,
            action: familyActivityLogs.action,
            details: familyActivityLogs.details,
            createdAt: familyActivityLogs.createdAt,
            actorName: profiles.displayName,
          })
          .from(familyActivityLogs)
          .leftJoin(profiles, eq(profiles.userId, familyActivityLogs.actorUserId))
          .where(eq(familyActivityLogs.profileId, viewer.profile.id))
          .orderBy(desc(familyActivityLogs.createdAt))
          .limit(12)
      : Promise.resolve([]),
  ]);

  const redeemMessages = {
    access_granted: t.family.redeemed,
    invalid_code: t.family.invalidCode,
    owner_cannot_redeem: t.family.ownerCannotRedeem,
    already_manager: t.family.alreadyManager,
    invalid: t.family.invalidCode,
    unauthorized: t.common.error,
  };

  const redeemCard = (
    <Card className="p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink">
          <KeyRound className="size-4.5" aria-hidden />
        </span>
        <div>
          <h2 className="font-editorial text-xl font-bold text-ink">{t.family.redeemTitle}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">{t.family.redeemDesc}</p>
        </div>
      </div>
      <ActionForm action={redeemManagerInviteAction} messages={redeemMessages} showInline className="mt-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field label={t.family.codeLabelShort} htmlFor="family-invite-code" className="flex-1">
            <Input
              id="family-invite-code"
              name="code"
              placeholder="FAM-XXXX-XXXX"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              minLength={8}
              maxLength={20}
              className="font-mono uppercase tracking-[0.12em]"
            />
          </Field>
          <ActionSubmit pendingText={t.family.redeeming} className="shrink-0">
            {t.family.redeem}
          </ActionSubmit>
        </div>
      </ActionForm>
    </Card>
  );

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader kicker={t.nav.family} title={t.family.title} subtitle={t.family.subtitle} />

      <div className="space-y-5">
        {viewer ? (
          <>
            <FamilyInviteCard />

            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-editorial text-xl font-bold text-ink">{t.family.managersTitle}</h2>
                <Badge tone={managerRows.length > 0 ? "mustard" : "neutral"}>
                  {t.family.managerCount.replace("{count}", String(managerRows.length))}
                </Badge>
              </div>

              {managerRows.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-line-strong bg-paper/50 px-4 py-6 text-center">
                  <p className="text-sm text-muted">{t.family.noManagers}</p>
                </div>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {managerRows.map((row) => (
                    <li
                      key={row.id}
                      className="flex flex-col gap-3 rounded-2xl border border-line bg-paper/40 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-shankha text-ink">
                          <UserRound className="size-4.5" aria-hidden />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-ink">
                            {row.managerName ||
                              (isBn ? "পরিবারের সদস্য" : "Family member")}
                            <span className="ml-2 font-mono text-xs font-medium text-muted">{maskPhone(row.phone)}</span>
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {row.permissions.includes("edit_profile") ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-shankha px-2.5 py-0.5 text-[10px] font-semibold text-ink">
                                <Pencil className="size-2.5" aria-hidden />
                                {t.family.permissionEdit}
                              </span>
                            ) : null}
                            {row.permissions.includes("shortlist") ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-shankha px-2.5 py-0.5 text-[10px] font-semibold text-ink">
                                <Bookmark className="size-2.5" aria-hidden />
                                {t.family.permissionShortlist}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1.5 text-[11px] text-muted">
                            {t.family.addedOn.replace("{date}", formatDate(row.createdAt, locale))}
                          </p>
                        </div>
                      </div>
                      <ActionForm
                        action={revokeManagerAction}
                        messages={{
                          access_revoked: t.family.revoked,
                          not_found: t.common.error,
                          invalid: t.common.error,
                        }}
                      >
                        <input type="hidden" name="managerId" value={row.id} />
                        <ConfirmSubmit
                          variant="outline"
                          size="sm"
                          message={
                            isBn
                              ? "এই সদস্যের পরিবারের অ্যাক্সেস সরিয়ে দেবেন? তিনি আর প্রোফাইল সম্পাদনা বা তালিকা দেখতে পারবেন না।"
                              : "Remove this person's family access? They will no longer be able to edit the profile or view the shortlist."
                          }
                          className="w-full text-sindoor hover:border-sindoor hover:bg-sindoor-soft sm:w-auto"
                        >
                          <UserX aria-hidden />
                          {t.family.revoke}
                        </ConfirmSubmit>
                      </ActionForm>
                    </li>
                  ))}
                </ul>
              )}

              <p className="mt-4 flex items-start gap-2 rounded-xl border border-line bg-paper px-3.5 py-3 text-xs leading-relaxed text-muted">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-moss" aria-hidden />
                {t.family.ownerOnlyNote}
              </p>
            </Card>
          </>
        ) : null}

        {redeemCard}

        <Card className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-ink">
              <UsersRound className="size-4.5" aria-hidden />
            </span>
            <div>
              <h2 className="font-editorial text-xl font-bold text-ink">{t.family.managedTitle}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{t.family.managedDesc}</p>
            </div>
          </div>

          {managed.length === 0 ? (
            <EmptyState
              className="mt-5 border-line bg-paper/40 py-8"
              icon={<UsersRound className="size-5" aria-hidden />}
              title={isBn ? "এখনও কোনো প্রোফাইল পরিচালনা করছেন না" : "You are not helping manage a profile yet"}
              body={
                isBn
                  ? "পরিবারের সদস্যের কাছ থেকে আমন্ত্রণ কোড নিয়ে উপরে লিখুন।"
                  : "Enter the invite code you received from your family member above."
              }
            />
          ) : (
            <ul className="mt-4 space-y-2.5">
              {managed.map((item) => (
                <li
                  key={item.profile.id}
                  className="rounded-2xl border border-line bg-paper/40 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-ink">{item.profile.displayName}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {item.profile.livesInKolkata
                          ? item.profile.currentCity || (isBn ? "কলকাতা" : "Kolkata")
                          : item.profile.currentCity || (isBn ? "কলকাতার বাইরে" : "Outside Kolkata")}
                        {" · "}
                        {t.enums.profileStatus[item.profile.status]}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {item.permissions.includes("edit_profile") ? (
                          <Badge tone="mustard" className="text-[10px]">
                            <Pencil className="size-2.5" aria-hidden />
                            {t.family.permissionEdit}
                          </Badge>
                        ) : null}
                        {item.permissions.includes("shortlist") ? (
                          <Badge className="text-[10px]">
                            <Bookmark className="size-2.5" aria-hidden />
                            {t.family.permissionShortlist}
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {item.permissions.includes("edit_profile") ? (
                        <Link
                          href={`/family/members/${item.profile.id}/edit`}
                          className={buttonVariants({ size: "sm" })}
                        >
                          <Pencil aria-hidden />
                          {t.family.manageProfile}
                        </Link>
                      ) : null}
                      {item.permissions.includes("shortlist") ? (
                        <Link
                          href={`/family/members/${item.profile.id}/shortlist`}
                          className={buttonVariants({
                            variant: item.permissions.includes("edit_profile") ? "outline" : "primary",
                            size: "sm",
                          })}
                        >
                          <Bookmark aria-hidden />
                          {t.nav.shortlist}
                          <ArrowRight aria-hidden />
                        </Link>
                      ) : null}
                    </div>
                  </div>
                  <p className="mt-3 border-t border-line pt-2.5 text-[11px] leading-relaxed text-muted">
                    {t.family.ownerOnlyNote}
                  </p>
                </li>
              ))}
            </ul>
          )}

          {viewer && activityRows.length > 0 ? (
            <div className="mt-6 border-t border-line pt-5">
              <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                {isBn ? "পরিবারের কার্যকলাপের ইতিহাস" : "Family activity history"}
              </h3>
              <ul className="mt-3 space-y-2">
                {activityRows.map((log) => (
                  <li key={log.id} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-paper/40 px-3 py-2 text-xs">
                    <span className="text-ink">
                      <strong>{log.actorName ?? (isBn ? "পরিবারের সদস্য" : "Family member")}</strong>{" "}
                      · {log.action === "edited_profile"
                        ? isBn
                          ? "প্রোফাইল সম্পাদনা করেছেন"
                          : "edited profile details"
                        : isBn
                          ? "শর্টলিস্ট থেকে সরিয়েছেন"
                          : "removed from shortlist"}
                    </span>
                    <span className="shrink-0 text-[11px] text-muted">{formatDate(log.createdAt, locale)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>

        <div className="flex items-start gap-3 rounded-3xl border border-ink bg-ink p-5 text-shankha">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-mustard" aria-hidden />
          <div>
            <p className="font-editorial text-lg font-bold">{t.family.safetyTitle}</p>
            <p className="mt-1 text-xs leading-relaxed text-shankha/70">{t.family.safetyBody}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
