import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, BookmarkX, Pencil, ShieldCheck, UsersRound } from "lucide-react";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { locations, profiles, shortlists } from "@/db/schema";
import { ProfileCard } from "@/components/app/profile-card";
import { EmptyState, NoticeCard, PageHeader } from "@/components/app/profile-bits";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { buttonVariants } from "@/components/ui/button";
import { removeManagedShortlistAction } from "@/app/actions/family";
import { getPhotoMapForProfiles, getProfileAccess, locationLabel } from "@/lib/data/access";
import { getSessionUser } from "@/lib/auth";
import { calculateAge } from "@/lib/format";
import { getI18n } from "@/lib/i18n";

export const metadata = { title: "Manage shortlist" };

export default async function ManageShortlistPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const access = await getProfileAccess(user.id, id);
  if (!access || access.isOwner) notFound();
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";

  const back = (
    <Link href="/family" className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
      <ArrowLeft className="size-3.5" aria-hidden />
      {t.family.title}
    </Link>
  );

  if (!access.permissions.includes("shortlist")) {
    return (
      <div className="mx-auto max-w-lg">
        {back}
        <NoticeCard
          tone="warning"
          icon={<ShieldCheck className="size-5 text-ink" aria-hidden />}
          title={isBn ? "তালিকা দেখার অনুমতি নেই" : "You do not have permission to view this shortlist"}
          body={
            isBn
              ? "প্রোফাইলের মালিক আপনাকে শুধু প্রোফাইল সম্পাদনার অনুমতি দিয়েছেন। তালিকা দেখতে নতুন আমন্ত্রণ কোড চান।"
              : "The profile owner has given you profile editing access only. Ask them for a new invite code to view the shortlist."
          }
          action={
            <Link href="/family" className={buttonVariants({ size: "sm" })}>
              {t.family.title}
            </Link>
          }
        />
      </div>
    );
  }

  const p = access.profile;
  const db = await getDb();
  const rows = await db
    .select({ targetProfileId: shortlists.targetProfileId })
    .from(shortlists)
    .where(eq(shortlists.profileId, p.id))
    .orderBy(desc(shortlists.createdAt));

  const targetIds = rows.map((row) => row.targetProfileId);
  const [profileRows, allLocations] = await Promise.all([
    targetIds.length > 0 ? db.select().from(profiles).where(inArray(profiles.id, targetIds)) : Promise.resolve([]),
    db.select().from(locations),
  ]);

  const approved = profileRows.filter((row) => row.status === "approved" && row.visibility !== "hidden");
  const photoMap = await getPhotoMapForProfiles(
    p.id,
    approved.map((row) => ({ id: row.id, photoVisibility: row.photoVisibility })),
  );
  const locMap = new Map(allLocations.map((row) => [row.id, row]));
  const locLabel = (localityId: string | null) => {
    if (!localityId) return "";
    const row = locMap.get(localityId);
    return row ? locationLabel(row, locale) : "";
  };
  const ordered = rows
    .map((row) => approved.find((item) => item.id === row.targetProfileId))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const messages = {
    shortlist_removed: isBn ? "তালিকা থেকে সরানো হয়েছে।" : "Removed from the shortlist.",
    forbidden: isBn ? "আপনার এই কাজের অনুমতি নেই।" : "You do not have permission to do that.",
    invalid: t.common.error,
  };

  return (
    <div>
      {back}
      <PageHeader
        kicker={t.nav.shortlist}
        title={`${p.displayName}${isBn ? "-এর তালিকা" : "'s shortlist"}`}
        subtitle={
          isBn
            ? "এই প্রোফাইলগুলো প্রোফাইলের মালিক পছন্দের তালিকায় রেখেছেন। আপনি সাহায্য করতে পারেন, সিদ্ধান্ত মালিকেরই।"
            : "Profiles the owner has saved for later. You can help curate the list, but decisions belong to the owner."
        }
        actions={
          access.permissions.includes("edit_profile") ? (
            <Link href={`/manage/${p.id}/edit`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              <Pencil aria-hidden />
              {t.family.manageProfile}
            </Link>
          ) : null
        }
      />

      <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-line bg-shankha px-4 py-3 text-xs leading-relaxed text-muted">
        <UsersRound className="mt-0.5 size-4 shrink-0 text-ink" aria-hidden />
        <p>{t.family.ownerOnlyNote}</p>
      </div>

      {ordered.length === 0 ? (
        <EmptyState
          icon={<UsersRound className="size-5" aria-hidden />}
          title={t.shortlist.emptyTitle}
          body={t.shortlist.emptyBody}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {ordered.map((item) => {
            const photo = item.photoVisibility === "hidden" ? null : photoMap.get(item.id)?.[0]?.id ?? null;
            const localityLabel = item.livesInKolkata
              ? locLabel(item.currentLocalityId) || item.currentCity || (isBn ? "কলকাতা" : "Kolkata")
              : item.currentCity || (isBn ? "কলকাতার বাইরে" : "Outside Kolkata");
            return (
              <div key={item.id} className="flex flex-col gap-2">
                <Link href={`/profiles/${item.id}`} className="block flex-1">
                  <ProfileCard
                    profileId={item.id}
                    displayName={item.displayName}
                    age={calculateAge(item.dateOfBirth)}
                    localityLabel={localityLabel}
                    occupation={item.occupation}
                    employer={item.employer}
                    qualificationLabel={item.qualification ? t.enums.education[item.qualification] : null}
                    primaryPhotoId={photo}
                    areas={item.settlementAreaIds.map(locLabel).filter(Boolean)}
                    className="h-full"
                  />
                </Link>
                <ActionForm action={removeManagedShortlistAction} messages={messages}>
                  <input type="hidden" name="profileId" value={p.id} />
                  <input type="hidden" name="targetProfileId" value={item.id} />
                  <ActionSubmit variant="ghost" size="sm" className="w-full text-muted hover:text-sindoor">
                    <BookmarkX aria-hidden />
                    {t.shortlist.remove}
                  </ActionSubmit>
                </ActionForm>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
