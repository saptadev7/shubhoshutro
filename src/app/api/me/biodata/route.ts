import { NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { locations, mediaObjects, profilePhotos, profilePreferences, profiles } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { buildBiodataModel } from "@/lib/biodata";
import { biodataFileSlug, renderBiodataHtml } from "@/lib/biodata-html";
import { getObjectBytes } from "@/lib/media-storage";

export const dynamic = "force-dynamic";

/**
 * Authenticated direct download of the member's own biodata as a self-contained,
 * print-ready HTML file containing every profile and partner-preference field.
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = await getDb();
  const profileRows = await db.select().from(profiles).where(eq(profiles.userId, user.id)).limit(1);
  const profile = profileRows[0];
  if (!profile) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!profile.onboardingCompletedAt || !user.phoneVerifiedAt) {
    return NextResponse.json({ error: "onboarding_incomplete" }, { status: 403 });
  }
  if (profile.status === "suspended") {
    return NextResponse.json({ error: "suspended" }, { status: 403 });
  }

  const [prefRows, locationRows, photoRows] = await Promise.all([
    db.select().from(profilePreferences).where(eq(profilePreferences.profileId, profile.id)).limit(1),
    db
      .select({ id: locations.id, name: locations.name, nameBn: locations.nameBn })
      .from(locations),
    db
      .select({ media: mediaObjects })
      .from(profilePhotos)
      .innerJoin(mediaObjects, eq(mediaObjects.id, profilePhotos.mediaId))
      .where(and(eq(profilePhotos.profileId, profile.id), eq(profilePhotos.status, "approved")))
      .orderBy(desc(profilePhotos.isPrimary), asc(profilePhotos.sortOrder))
      .limit(1),
  ]);

  const prefs = prefRows[0];
  if (!prefs) return NextResponse.json({ error: "not_found" }, { status: 404 });

  let photoSrc: string | null = null;
  const photo = photoRows[0]?.media;
  if (photo) {
    try {
      const bytes = photo.objectKey
        ? (await getObjectBytes(photo.objectKey))?.bytes ?? null
        : photo.data ?? null;
      if (bytes && bytes.byteLength > 0 && bytes.byteLength <= 6_000_000) {
        photoSrc = `data:${photo.mimeType};base64,${Buffer.from(bytes).toString("base64")}`;
      }
    } catch {
      // The biodata still downloads without the photograph if storage is unavailable.
    }
  }

  const model = buildBiodataModel({
    profile,
    prefs,
    locations: locationRows,
    locale: user.locale === "bn" ? "bn" : "en",
    photoSrc,
  });
  const html = renderBiodataHtml(model);
  const filename = `biodata-${biodataFileSlug(profile.displayName)}.html`;

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
