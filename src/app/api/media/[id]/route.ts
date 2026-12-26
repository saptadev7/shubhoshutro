import { NextResponse } from "next/server";
import { and, eq, or } from "drizzle-orm";
import { getDb } from "@/db";
import {
  blocks,
  hiddenProfiles,
  locations,
  mediaObjects,
  profilePhotos,
  profilePreferences,
  profiles,
  users,
} from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import {
  defaultPreferences,
  isActiveConnection,
  toDiscoveryParty,
  toMatchProfile,
} from "@/lib/data/access";
import { passesVisibilityFilters } from "@/lib/domain/matching";
import { canDiscover, isIdentityVerified } from "@/lib/domain/verification";
import { getObjectBytes } from "@/lib/media-storage";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const db = await getDb();
  const rows = await db
    .select({
      photo: profilePhotos,
      profile: profiles,
      media: mediaObjects,
      targetIdentityStatus: users.identityVerificationStatus,
      targetAadhaarVerifiedAt: users.aadhaarVerifiedAt,
    })
    .from(profilePhotos)
    .innerJoin(profiles, eq(profiles.id, profilePhotos.profileId))
    .innerJoin(users, eq(users.id, profiles.userId))
    .innerJoin(mediaObjects, eq(mediaObjects.id, profilePhotos.mediaId))
    .where(eq(profilePhotos.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const isStaff = user.role === "admin" || user.role === "moderator";
  const isOwner = row.profile.userId === user.id;
  let allowed = false;

  if (isStaff || isOwner) {
    allowed = true;
  } else if (
    row.photo.status === "approved" &&
    row.profile.status === "approved" &&
    row.profile.visibility !== "hidden" &&
    row.profile.availability === "actively_looking"
  ) {
    const ownRows = await db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, user.id))
      .limit(1);
    const own = ownRows[0];
    let isHiddenByViewer = false;
    if (own) {
      const hiddenRows = await db
        .select({ profileId: hiddenProfiles.profileId })
        .from(hiddenProfiles)
        .where(and(eq(hiddenProfiles.profileId, own.id), eq(hiddenProfiles.hiddenProfileId, row.profile.id)))
        .limit(1);
      isHiddenByViewer = hiddenRows.length > 0;
    }

    // Two-way audience rule: an explicit visibility preference on either side hides this photo.
    const viewerParty = own
      ? toDiscoveryParty(own, {
          identityVerificationStatus: user.identityVerificationStatus,
          aadhaarVerifiedAt: user.aadhaarVerifiedAt,
        })
      : null;
    const targetParty = {
      audience: row.profile.discoveryAudience ?? ("undecided" as const),
      verified: isIdentityVerified({
        identityVerificationStatus: row.targetIdentityStatus,
        aadhaarVerifiedAt: row.targetAadhaarVerifiedAt,
      }),
    };
    const audienceAllowed = Boolean(viewerParty && canDiscover(viewerParty, targetParty));

    const isBlocked = own
      ? (
          await db
            .select({ blockerProfileId: blocks.blockerProfileId })
            .from(blocks)
            .where(
              or(
                and(eq(blocks.blockerProfileId, own.id), eq(blocks.blockedProfileId, row.profile.id)),
                and(eq(blocks.blockerProfileId, row.profile.id), eq(blocks.blockedProfileId, own.id)),
              ),
            )
            .limit(1)
        ).length > 0
      : false;

    const connected = own ? await isActiveConnection(own.id, row.profile.id) : false;

    let passesVisibility = row.profile.visibility === "visible" || connected;
    if (row.profile.visibility === "restricted" && !connected && own) {
      const [ownerPrefsRows, ownPrefsRows, ownerLocRows, ownLocRows] = await Promise.all([
        db.select().from(profilePreferences).where(eq(profilePreferences.profileId, row.profile.id)).limit(1),
        db.select().from(profilePreferences).where(eq(profilePreferences.profileId, own.id)).limit(1),
        row.profile.currentLocalityId
          ? db.select().from(locations).where(eq(locations.id, row.profile.currentLocalityId)).limit(1)
          : Promise.resolve([]),
        own.currentLocalityId
          ? db.select().from(locations).where(eq(locations.id, own.currentLocalityId)).limit(1)
          : Promise.resolve([]),
      ]);
      const ownerMatch = toMatchProfile(
        row.profile,
        ownerPrefsRows[0] ?? defaultPreferences(row.profile.id),
        ownerLocRows[0] ?? null,
      );
      const viewerMatch = toMatchProfile(
        own,
        ownPrefsRows[0] ?? defaultPreferences(own.id),
        ownLocRows[0] ?? null,
      );
      passesVisibility = passesVisibilityFilters(ownerMatch, viewerMatch);
    }

    if (audienceAllowed && !isBlocked && !isHiddenByViewer && passesVisibility) {
      if (row.profile.photoVisibility === "all") {
        allowed = true;
      } else if (row.profile.photoVisibility === "connections") {
        allowed = connected;
      }
    }
  }

  if (!allowed) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  let storedBytes: Uint8Array | null = null;
  if (row.media.objectKey) {
    try {
      const stored = await getObjectBytes(row.media.objectKey);
      storedBytes = stored?.bytes ?? null;
    } catch {
      return NextResponse.json({ error: "storage_unavailable" }, { status: 502 });
    }
  } else if (row.media.data) {
    storedBytes = row.media.data;
  }

  if (!storedBytes) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const bytes = Buffer.from(storedBytes);
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": row.media.mimeType,
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "private, max-age=300, no-store",
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
