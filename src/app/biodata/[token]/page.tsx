import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { biodataShareTokens, locations, profilePreferences, profiles } from "@/db/schema";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/app/profile-bits";
import { Badge, Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { locationLabel } from "@/lib/data/access";
import { calculateAge, formatHeight } from "@/lib/format";
import { getI18n } from "@/lib/i18n";

export const metadata = {
  title: "Shared Matrimonial Biodata",
  robots: { index: false, follow: false },
};

export default async function SharedBiodataPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const db = await getDb();
  const now = new Date();

  const tokenRows = await db
    .select()
    .from(biodataShareTokens)
    .where(
      and(
        eq(biodataShareTokens.token, token),
        isNull(biodataShareTokens.revokedAt),
        gt(biodataShareTokens.expiresAt, now),
      ),
    )
    .limit(1);

  const tokenRecord = tokenRows[0];
  if (!tokenRecord) notFound();

  const [profileRows, prefsRows, allLocations] = await Promise.all([
    db.select().from(profiles).where(eq(profiles.id, tokenRecord.profileId)).limit(1),
    db.select().from(profilePreferences).where(eq(profilePreferences.profileId, tokenRecord.profileId)).limit(1),
    db.select().from(locations),
  ]);

  const profile = profileRows[0];
  const prefs = prefsRows[0];
  if (!profile || profile.status === "suspended") notFound();

  const { locale, t } = await getI18n();
  const isBn = locale === "bn";
  const locMap = new Map(allLocations.map((row) => [row.id, row]));
  const locLabel = (id: string) => {
    const row = locMap.get(id);
    return row ? locationLabel(row, locale) : "";
  };

  const age = calculateAge(profile.dateOfBirth);
  const height = formatHeight(profile.heightCm);
  const settlementAreas = profile.settlementAreaIds.map(locLabel).filter(Boolean);
  const preferredAreas = prefs?.preferredAreaIds.map(locLabel).filter(Boolean) ?? [];
  const currentLocation = profile.currentLocalityId ? locMap.get(profile.currentLocalityId) : null;

  // Never expose exact street address, pincode, phone, email, or Aadhaar details.
  const currentResidence =
    profile.livesInKolkata && currentLocation
      ? locationLabel(currentLocation, locale)
      : [profile.currentCity, profile.currentCountry].filter(Boolean).join(", ") || (isBn ? "কলকাতা" : "Kolkata");

  return (
    <div className="min-h-dvh bg-paper/50 px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Logo href="/" variant="dark" className="w-32" />
          <Badge tone="mustard">{isBn ? "পারিবারিক শেয়ার লিংক" : "Family Share Link"}</Badge>
        </div>

        <Card className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-sindoor">
                {isBn ? "বিবাহের জীবনবৃত্তান্ত" : "Matrimonial Biodata"}
              </p>
              <h1 className="mt-1 font-editorial text-2xl font-bold text-ink sm:text-3xl">
                {profile.displayName}, {age}
              </h1>
              <p className="mt-1 text-sm text-muted">
                {currentResidence}
                {height ? ` · ${height.ft}′ ${height.inch}″ (${profile.heightCm} cm)` : ""}
                {` · ${t.enums.marital[profile.maritalStatus]}`}
              </p>
            </div>
            <Avatar name={profile.displayName} className="size-16 text-xl" />
          </div>

          <div className="mt-6 space-y-6 text-sm leading-relaxed text-ink">
            {profile.about ? (
              <section>
                <h2 className="font-editorial text-lg font-bold text-ink">{isBn ? "পরিচিতি" : "About"}</h2>
                <p className="mt-1.5 text-ink/90">{profile.about}</p>
              </section>
            ) : null}

            <section>
              <h2 className="font-editorial text-lg font-bold text-ink">{t.profile.kolkataTitle}</h2>
              <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted">{isBn ? "বর্তমান শহর / এলাকা" : "Current city / area"}</dt>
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

            {(profile.qualification || profile.occupation || profile.employer) ? (
              <section>
                <h2 className="font-editorial text-lg font-bold text-ink">{isBn ? "শিক্ষা ও কর্মজীবন" : "Education & Career"}</h2>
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
                      <dd className="font-semibold">{profile.occupation}</dd>
                    </div>
                  ) : null}
                  {profile.employer ? (
                    <div>
                      <dt className="text-xs text-muted">{t.fields.employer}</dt>
                      <dd className="font-semibold">{profile.employer}</dd>
                    </div>
                  ) : null}
                </dl>
              </section>
            ) : null}

            {(profile.familyType || profile.fatherOccupation || profile.motherOccupation || profile.siblings || profile.familyIntro) ? (
              <section>
                <h2 className="font-editorial text-lg font-bold text-ink">{isBn ? "পরিবার" : "Family"}</h2>
                <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                  {profile.familyType ? (
                    <div>
                      <dt className="text-xs text-muted">{t.fields.familyType}</dt>
                      <dd className="font-semibold">{t.enums.familyType[profile.familyType]}</dd>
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
            ) : null}

            {profile.horoscopeVisible &&
            (profile.gotra || profile.rashi || profile.nakshatra || profile.manglikStatus || profile.birthTime || profile.birthPlace) ? (
              <section>
                <h2 className="font-editorial text-lg font-bold text-ink">{isBn ? "জ্যোতিষ ও জন্ম তথ্য" : "Horoscope & Birth Details"}</h2>
                <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                  {profile.gotra ? (
                    <div>
                      <dt className="text-xs text-muted">{isBn ? "গোত্র" : "Gotra"}</dt>
                      <dd className="font-semibold">{profile.gotra}</dd>
                    </div>
                  ) : null}
                  {profile.rashi ? (
                    <div>
                      <dt className="text-xs text-muted">{isBn ? "রাশি" : "Rashi"}</dt>
                      <dd className="font-semibold">{profile.rashi}</dd>
                    </div>
                  ) : null}
                  {profile.nakshatra ? (
                    <div>
                      <dt className="text-xs text-muted">{isBn ? "নক্ষত্র" : "Nakshatra"}</dt>
                      <dd className="font-semibold">{profile.nakshatra}</dd>
                    </div>
                  ) : null}
                  {profile.manglikStatus ? (
                    <div>
                      <dt className="text-xs text-muted">{isBn ? "মাঙ্গলিক অবস্থা" : "Manglik status"}</dt>
                      <dd className="font-semibold">{profile.manglikStatus.replace(/_/g, " ")}</dd>
                    </div>
                  ) : null}
                  {profile.birthTime ? (
                    <div>
                      <dt className="text-xs text-muted">{isBn ? "জন্ম সময়" : "Birth time"}</dt>
                      <dd className="font-semibold">{profile.birthTime}</dd>
                    </div>
                  ) : null}
                  {profile.birthPlace ? (
                    <div>
                      <dt className="text-xs text-muted">{isBn ? "জন্মস্থান" : "Birth place"}</dt>
                      <dd className="font-semibold">{profile.birthPlace}</dd>
                    </div>
                  ) : null}
                </dl>
              </section>
            ) : null}

            {prefs ? (
              <section>
                <h2 className="font-editorial text-lg font-bold text-ink">{isBn ? "পাত্র/পাত্রীর প্রত্যাশা" : "Partner Preferences"}</h2>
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
                </dl>
              </section>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-[11px] text-muted">
                {isBn
                  ? "গোপনীয়তার জন্য মোবাইল নম্বর, ইমেইল, আধার তথ্য এবং সঠিক ঠিকানা এখানে অন্তর্ভুক্ত করা হয়নি।"
                  : "Phone number, email, Aadhaar details, and exact address are omitted for privacy."}
              </p>
              <Link href="/login" className={buttonVariants({ size: "sm" })}>
                {isBn ? "শুভসূত্রে যোগ দিন" : "Join Shubhoshutro"}
              </Link>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
