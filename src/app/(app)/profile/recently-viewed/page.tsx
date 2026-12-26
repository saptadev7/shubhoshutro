import Link from "next/link";
import { ArrowLeft, Clock, Users } from "lucide-react";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { profileViews, profiles } from "@/db/schema";
import { ProfileCard } from "@/components/app/profile-card";
import { EmptyState, PageHeader } from "@/components/app/profile-bits";
import { buttonVariants } from "@/components/ui/button";
import {
  filterDiscoverableProfileIds,
  getAllLocations,
  getPhotoMapForProfiles,
  locationLabel,
  requireViewer,
  viewerDiscoveryParty,
} from "@/lib/data/access";
import { calculateAge } from "@/lib/format";
import { getI18n } from "@/lib/i18n";

export const metadata = { title: "Recently viewed" };

export default async function RecentProfilesPage() {
  const viewer = await requireViewer();
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const db = await getDb();

  const viewRows = await db
    .select({ targetProfileId: profileViews.targetProfileId, viewedAt: profileViews.viewedAt })
    .from(profileViews)
    .where(eq(profileViews.viewerProfileId, viewer.profile.id))
    .orderBy(desc(profileViews.viewedAt))
    .limit(24);

  const targetIds = viewRows.map((r) => r.targetProfileId);
  const [profileRows, allLocations] = await Promise.all([
    targetIds.length > 0 ? db.select().from(profiles).where(inArray(profiles.id, targetIds)) : Promise.resolve([]),
    getAllLocations(),
  ]);

  const discoverable = await filterDiscoverableProfileIds(viewerDiscoveryParty(viewer), targetIds);
  const visible = profileRows.filter(
    (p) => p.status === "approved" && p.visibility !== "hidden" && discoverable.has(p.id),
  );
  const photoMap = await getPhotoMapForProfiles(
    viewer.profile.id,
    visible.map((p) => ({ id: p.id, photoVisibility: p.photoVisibility })),
  );
  const locMap = new Map(allLocations.map((row) => [row.id, row]));
  const locLabel = (id: string | null) => {
    if (!id) return "";
    const row = locMap.get(id);
    return row ? locationLabel(row, locale) : "";
  };

  const ordered = viewRows
    .map((r) => visible.find((p) => p.id === r.targetProfileId))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <div>
      <Link href="/profile" className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" aria-hidden />
        {t.nav.myProfile}
      </Link>
      <PageHeader
        kicker={isBn ? "ব্যক্তিগত তালিকা" : "Private history"}
        title={isBn ? "সম্প্রতি দেখা প্রোফাইল" : "Recently viewed profiles"}
        subtitle={
          isBn
            ? "এই তালিকাটি শুধু আপনিই দেখতে পান — অন্য সদস্যদের জানানো হয় না।"
            : "Only you can see this list — other members are not notified when you view their profile."
        }
      />

      {ordered.length === 0 ? (
        <EmptyState
          icon={<Clock className="size-5" aria-hidden />}
          title={isBn ? "এখনও কোনো প্রোফাইল দেখা হয়নি" : "No recently viewed profiles yet"}
          body={isBn ? "অনুসন্ধান থেকে প্রোফাইল দেখলে এখানে তা সংরক্ষিত থাকবে।" : "Profiles you open from search or recommendations will appear here."}
          action={
            <Link href="/discover" className={buttonVariants({ size: "sm" })}>
              <Users className="size-4" aria-hidden />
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
              <ProfileCard
                key={p.id}
                profileId={p.id}
                displayName={p.displayName}
                age={calculateAge(p.dateOfBirth)}
                localityLabel={localityLabel}
                occupation={p.occupation}
                employer={p.employer}
                qualificationLabel={p.qualification ? t.enums.education[p.qualification] : null}
                primaryPhotoId={photo}
                areas={p.settlementAreaIds.map(locLabel).filter(Boolean)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
