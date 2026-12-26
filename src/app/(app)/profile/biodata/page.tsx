import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { and, asc, desc, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { biodataShareTokens, locations, profilePhotos } from "@/db/schema";
import { BiodataShareCard } from "@/components/app/biodata-share-card";
import { PrintBiodataButton } from "@/components/app/print-biodata-button";
import { Logo } from "@/components/brand/logo";
import { Card } from "@/components/ui/card";
import { requireViewer, locationLabel } from "@/lib/data/access";
import { calculateAge, formatHeight } from "@/lib/format";
import { getI18n } from "@/lib/i18n";

export const metadata = { title: "Matrimonial biodata" };

export default async function BiodataPage() {
  const viewer = await requireViewer();
  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const { profile, prefs, location } = viewer;

  const db = await getDb();
  const now = new Date();
  const [photoRows, allLocations, shareRows] = await Promise.all([
    db
      .select({ id: profilePhotos.id })
      .from(profilePhotos)
      .where(and(eq(profilePhotos.profileId, profile.id), eq(profilePhotos.status, "approved")))
      .orderBy(desc(profilePhotos.isPrimary), asc(profilePhotos.sortOrder))
      .limit(1),
    db.select().from(locations),
    db
      .select({ token: biodataShareTokens.token, expiresAt: biodataShareTokens.expiresAt })
      .from(biodataShareTokens)
      .where(
        and(
          eq(biodataShareTokens.profileId, profile.id),
          isNull(biodataShareTokens.revokedAt),
          gt(biodataShareTokens.expiresAt, now),
        ),
      )
      .orderBy(desc(biodataShareTokens.createdAt))
      .limit(1),
  ]);
  const activeShare = shareRows[0] ?? null;

  const locMap = new Map(allLocations.map((row) => [row.id, row]));
  const locLabel = (id: string) => {
    const row = locMap.get(id);
    return row ? locationLabel(row, locale) : "";
  };

  const age = calculateAge(profile.dateOfBirth);
  const height = formatHeight(profile.heightCm);
  const settlementAreas = profile.settlementAreaIds.map(locLabel).filter(Boolean);
  const preferredAreas = prefs.preferredAreaIds.map(locLabel).filter(Boolean);
  const primaryPhotoId = photoRows[0]?.id ?? null;

  const currentResidence =
    profile.livesInKolkata && location
      ? locationLabel(location, locale)
      : profile.currentCity || (isBn ? "কলকাতা" : "Kolkata");

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/profile" className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
          <ArrowLeft className="size-3.5" aria-hidden />
          {t.nav.myProfile}
        </Link>
        <PrintBiodataButton label={isBn ? "প্রিন্ট / PDF সংরক্ষণ" : "Print / Save as PDF"} />
      </div>

      <BiodataShareCard
        activeToken={activeShare?.token ?? null}
        expiresAtIso={activeShare?.expiresAt.toISOString() ?? null}
        displayName={profile.displayName}
      />

      <Card className="p-6 sm:p-8 print:border-0 print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
          <div>
            <Logo variant="dark" className="w-32" />
            <p className="mt-2 text-xs font-semibold uppercase tracking-[0.14em] text-sindoor">
              {isBn ? "বিবাহের জীবনবৃত্তান্ত" : "Matrimonial Biodata"}
            </p>
            <h1 className="mt-1 font-editorial text-3xl font-bold text-ink">
              {profile.displayName}, {age}
            </h1>
            <p className="mt-1 text-sm text-muted">
              {currentResidence}
              {height ? ` · ${height.ft}′ ${height.inch}″ (${profile.heightCm} cm)` : ""}
              {` · ${t.enums.marital[profile.maritalStatus]}`}
            </p>
          </div>
          {primaryPhotoId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/media/${primaryPhotoId}`}
              alt={profile.displayName}
              className="size-28 rounded-2xl border border-line object-cover"
            />
          ) : null}
        </div>

        <div className="mt-6 space-y-6 text-sm leading-relaxed text-ink">
          {profile.about ? (
            <section>
              <h2 className="font-editorial text-lg font-bold text-ink">
                {isBn ? "পরিচিতি" : "About"}
              </h2>
              <p className="mt-1.5 text-ink/90">{profile.about}</p>
            </section>
          ) : null}

          <section>
            <h2 className="font-editorial text-lg font-bold text-ink">{t.profile.kolkataTitle}</h2>
            <dl className="mt-2 grid gap-2 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">{isBn ? "বর্তমান বসবাস" : "Current residence"}</dt>
                <dd className="font-semibold">{currentResidence}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{isBn ? "বিয়ের পরের পরিকল্পনা" : "Settlement plan"}</dt>
                <dd className="font-semibold">{t.enums.timeline[profile.settlementTimeline]}</dd>
              </div>
              {settlementAreas.length > 0 ? (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted">{t.profile.preferredAreas}</dt>
                  <dd className="font-semibold">{settlementAreas.join(", ")}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section>
            <h2 className="font-editorial text-lg font-bold text-ink">
              {isBn ? "শিক্ষা ও কর্মজীবন" : "Education & Career"}
            </h2>
            <dl className="mt-2 grid gap-2 sm:grid-cols-2">
              {profile.qualification ? (
                <div>
                  <dt className="text-xs text-muted">{t.fields.qualification}</dt>
                  <dd className="font-semibold">{t.enums.education[profile.qualification]}</dd>
                </div>
              ) : null}
              {profile.institution ? (
                <div>
                  <dt className="text-xs text-muted">{t.fields.institution}</dt>
                  <dd className="font-semibold">{profile.institution}</dd>
                </div>
              ) : null}
              {profile.occupation ? (
                <div>
                  <dt className="text-xs text-muted">{t.fields.occupation}</dt>
                  <dd className="font-semibold">
                    {profile.occupation}
                    {profile.employer ? ` · ${profile.employer}` : ""}
                  </dd>
                </div>
              ) : null}
              {profile.workLocation ? (
                <div>
                  <dt className="text-xs text-muted">{isBn ? "কর্মস্থল / পড়াশোনার স্থান" : "Work / study location"}</dt>
                  <dd className="font-semibold">{profile.workLocation}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section>
            <h2 className="font-editorial text-lg font-bold text-ink">
              {isBn ? "পারিবারিক তথ্য" : "Family Background"}
            </h2>
            <dl className="mt-2 grid gap-2 sm:grid-cols-2">
              {profile.familyType ? (
                <div>
                  <dt className="text-xs text-muted">{t.fields.familyType}</dt>
                  <dd className="font-semibold">{t.enums.familyType[profile.familyType]}</dd>
                </div>
              ) : null}
              {profile.familyLocation ? (
                <div>
                  <dt className="text-xs text-muted">{t.fields.familyLocation}</dt>
                  <dd className="font-semibold">{profile.familyLocation}</dd>
                </div>
              ) : null}
              {profile.fatherOccupation ? (
                <div>
                  <dt className="text-xs text-muted">{t.fields.fatherOccupation}</dt>
                  <dd className="font-semibold">{profile.fatherOccupation}</dd>
                </div>
              ) : null}
              {profile.motherOccupation ? (
                <div>
                  <dt className="text-xs text-muted">{t.fields.motherOccupation}</dt>
                  <dd className="font-semibold">{profile.motherOccupation}</dd>
                </div>
              ) : null}
              {profile.siblings ? (
                <div>
                  <dt className="text-xs text-muted">{t.fields.siblings}</dt>
                  <dd className="font-semibold">{profile.siblings}</dd>
                </div>
              ) : null}
              {profile.familyIntro ? (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted">{t.fields.familyIntro}</dt>
                  <dd className="mt-0.5 text-ink/90">{profile.familyIntro}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section>
            <h2 className="font-editorial text-lg font-bold text-ink">
              {isBn ? "পাত্র/পাত্রীর প্রত্যাশা" : "Partner Preferences"}
            </h2>
            <dl className="mt-2 grid gap-2 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">{isBn ? "বয়স" : "Age range"}</dt>
                <dd className="font-semibold">
                  {prefs.minAge} – {prefs.maxAge} {t.common.years}
                </dd>
              </div>
              {preferredAreas.length > 0 ? (
                <div>
                  <dt className="text-xs text-muted">{t.profile.preferredAreas}</dt>
                  <dd className="font-semibold">{preferredAreas.join(", ")}</dd>
                </div>
              ) : null}
              {prefs.familyExpectations ? (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted">{isBn ? "পারিবারিক প্রত্যাশা" : "Family expectations"}</dt>
                  <dd className="mt-0.5 text-ink/90">{prefs.familyExpectations}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          <p className="border-t border-line pt-4 text-[11px] text-muted">
            {isBn
              ? "গোপনীয়তার স্বার্থে এই জীবনবৃত্তান্তে মোবাইল নম্বর বা ঠিকানা অন্তর্ভুক্ত করা হয়নি। শুভসূত্র — দুই জীবন। এক শহর। একই ভবিষ্যৎ।"
              : "For your privacy, phone numbers and exact addresses are omitted from this biodata. Shubhoshutro — Two lives. One city. A shared future."}
          </p>
        </div>
      </Card>
    </div>
  );
}
