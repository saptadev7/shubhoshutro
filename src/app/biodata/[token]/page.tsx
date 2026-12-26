import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { biodataShareTokens, profilePreferences, profiles, users } from "@/db/schema";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/app/profile-bits";
import { Badge, Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth";
import { getAllLocations, toDiscoveryParty } from "@/lib/data/access";
import { buildBiodataModel } from "@/lib/biodata";
import { canDiscover, isIdentityVerified } from "@/lib/domain/verification";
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

  const [profileRows, prefsRows, allLocations, ownerRows] = await Promise.all([
    db.select().from(profiles).where(eq(profiles.id, tokenRecord.profileId)).limit(1),
    db.select().from(profilePreferences).where(eq(profilePreferences.profileId, tokenRecord.profileId)).limit(1),
    getAllLocations(),
    db
      .select({
        ownerId: users.id,
        identityVerificationStatus: users.identityVerificationStatus,
        aadhaarVerifiedAt: users.aadhaarVerifiedAt,
      })
      .from(users)
      .innerJoin(profiles, eq(profiles.userId, users.id))
      .where(eq(profiles.id, tokenRecord.profileId))
      .limit(1),
  ]);

  const profile = profileRows[0];
  const prefs = prefsRows[0];
  const owner = ownerRows[0];
  if (!profile || !prefs || !owner || profile.status === "suspended") notFound();

  // Two-way audience rule for signed-in viewers. Anonymous family/well-wishers following the
  // private share link are treated as non-verified viewers with no preference.
  const sessionUser = await getSessionUser();
  if (sessionUser) {
    const sessionRows =
      sessionUser.id === owner.ownerId
        ? []
        : await db.select().from(profiles).where(eq(profiles.userId, sessionUser.id)).limit(1);
    if (sessionRows[0]) {
      const viewerParty = toDiscoveryParty(sessionRows[0], {
        identityVerificationStatus: sessionUser.identityVerificationStatus,
        aadhaarVerifiedAt: sessionUser.aadhaarVerifiedAt,
      });
      const targetParty = toDiscoveryParty(profile, {
        identityVerificationStatus: owner.identityVerificationStatus,
        aadhaarVerifiedAt: owner.aadhaarVerifiedAt,
      });
      if (!canDiscover(viewerParty, targetParty)) notFound();
    }
  }
  const ownerVerified = isIdentityVerified({
    identityVerificationStatus: owner.identityVerificationStatus,
    aadhaarVerifiedAt: owner.aadhaarVerifiedAt,
  });

  const { locale } = await getI18n();
  const isBn = locale === "bn";
  // The shared link is seen by family/well-wishers, so no photograph or private contact data is included.
  const model = buildBiodataModel({ profile, prefs, locations: allLocations, locale });

  return (
    <div className="min-h-dvh bg-paper/50 px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Logo variant="dark" className="w-32" />
          <Badge tone="mustard">{isBn ? "পারিবারিক শেয়ার লিংক" : "Family Share Link"}</Badge>
        </div>

        <Card className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-sindoor">
                {model.documentTitle}
              </p>
              <h1 className="mt-1 font-editorial text-2xl font-bold text-ink sm:text-3xl">
                {model.name}, {model.age}
              </h1>
              <p className="mt-1 text-sm text-muted">{model.summary}</p>
              {ownerVerified ? (
                <Badge tone="moss" className="mt-2">
                  {isBn ? "পরিচয় আধার-যাচাইকৃত" : "Identity verified (Aadhaar)"}
                </Badge>
              ) : null}
            </div>
            <Avatar name={profile.displayName} className="size-16 text-xl" />
          </div>

          <div className="mt-6 space-y-6 text-sm leading-relaxed text-ink">
            {model.sections.map((section) => (
              <section key={section.id}>
                <h2 className="font-editorial text-lg font-bold text-ink">{section.title}</h2>
                <dl className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  {section.rows.map((row) => (
                    <div key={row.label} className={row.wide ? "sm:col-span-2" : undefined}>
                      <dt className="text-xs text-muted">{row.label}</dt>
                      <dd className="whitespace-pre-wrap font-semibold text-ink/90">{row.value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-[11px] text-muted">{model.privacyNote}</p>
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
