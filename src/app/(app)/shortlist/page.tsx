import Link from "next/link";
import { redirect } from "next/navigation";
import { BookmarkX, Users } from "lucide-react";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { profiles, shortlists } from "@/db/schema";
import { ProfileCard } from "@/components/app/profile-card";
import { EmptyState, PageHeader } from "@/components/app/profile-bits";
import { ActionForm, ActionSubmit } from "@/components/ui/action-form";
import { buttonVariants } from "@/components/ui/button";
import { toggleShortlistAction } from "@/app/actions/interests";
import {
  filterDiscoverableProfileIds,
  getAllLocations,
  getPhotoMapForProfiles,
  getViewer,
  locationLabel,
  viewerDiscoveryParty,
} from "@/lib/data/access";
import { calculateAge } from "@/lib/format";
import { getI18n } from "@/lib/i18n";

export default async function ShortlistPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/onboarding");
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";

  const db = await getDb();
  const me = viewer.profile.id;

  const rows = await db
    .select({ targetProfileId: shortlists.targetProfileId, createdAt: shortlists.createdAt })
    .from(shortlists)
    .where(eq(shortlists.profileId, me))
    .orderBy(desc(shortlists.createdAt));

  const targetIds = rows.map((row) => row.targetProfileId);
  const [profileRows, allLocations] = await Promise.all([
    targetIds.length > 0
      ? db
          .select()
          .from(profiles)
          .where(inArray(profiles.id, targetIds))
      : Promise.resolve([]),
    getAllLocations(),
  ]);

  const discoverable = await filterDiscoverableProfileIds(viewerDiscoveryParty(viewer), targetIds);
  const visible = profileRows.filter(
    (p) => p.status === "approved" && p.visibility !== "hidden" && discoverable.has(p.id),
  );
  const photoMap = await getPhotoMapForProfiles(
    me,
    visible.map((p) => ({ id: p.id, photoVisibility: p.photoVisibility })),
  );
  const locMap = new Map(allLocations.map((row) => [row.id, row]));
  const locLabel = (id: string | null) => {
    if (!id) return "";
    const row = locMap.get(id);
    return row ? locationLabel(row, locale) : "";
  };

  const ordered = rows
    .map((row) => visible.find((p) => p.id === row.targetProfileId))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <div>
      <PageHeader kicker={t.nav.shortlist} title={t.shortlist.title} subtitle={t.shortlist.subtitle} />

      {ordered.length === 0 ? (
        <EmptyState
          icon={<Users className="size-5" aria-hidden />}
          title={t.shortlist.emptyTitle}
          body={t.shortlist.emptyBody}
          action={
            <Link href="/discover" className={buttonVariants({ size: "sm" })}>
              {t.nav.search}
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {ordered.map((p) => {
            const photo = p.photoVisibility === "hidden" ? null : photoMap.get(p.id)?.[0]?.id ?? null;
            const localityLabel = p.livesInKolkata
              ? locLabel(p.currentLocalityId) || p.currentCity || (isBn ? "কলকাতা" : "Kolkata")
              : p.currentCity || (isBn ? "কলকাতার বাইরে" : "Outside Kolkata");
            return (
              <div key={p.id} className="flex min-w-0 flex-col gap-2">
                <ProfileCard
                  profileId={p.id}
                  displayName={p.displayName}
                  age={calculateAge(p.dateOfBirth)}
                  localityLabel={localityLabel}
                  occupation={p.occupation}
                  employer={p.employer}
                  qualificationLabel={p.qualification ? t.enums.education[p.qualification] : null}
                  primaryPhotoId={photo}
                  areas={p.settlementAreaIds.map(locLabel).filter(Boolean)}
                  className="flex-1"
                />
                <ActionForm
                  action={toggleShortlistAction}
                  messages={{
                    unshortlisted: t.shortlist.removed,
                    shortlisted: isBn ? "শর্টলিস্টে যোগ করা হয়েছে।" : "Added to your shortlist.",
                  }}
                >
                  <input type="hidden" name="targetProfileId" value={p.id} />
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
